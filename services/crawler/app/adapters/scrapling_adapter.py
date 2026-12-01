"""Panama local-portal adapter using ONLY Scrapling's HTTP Fetcher/Selector.

Per architecture.md §5: HTTP ``Fetcher`` only, robots.txt respected.
Strictly NO StealthyFetcher, NO Playwright/Chromium, NO anti-bot or
CAPTCHA bypass, NO proxy rotation. If a portal blocks access or its
robots.txt disallows the path, the source is abandoned for that run.
"""

from __future__ import annotations

import asyncio
import unicodedata
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser

from app.adapters.base import JobSourceAdapter
from app.models import Modality, NormalizedJob

USER_AGENT = "RumboCrawler/0.1 (+proyecto educativo; respeta robots.txt)"


class RobotsDisallowedError(RuntimeError):
    """Raised when robots.txt disallows crawling the requested URL."""


class ScraplingUnavailableError(RuntimeError):
    """Raised when the scrapling core package is not installed."""


def _load_fetcher() -> object:
    try:
        from scrapling.fetchers import Fetcher
    except ImportError:
        try:
            from scrapling import Fetcher  # type: ignore[attr-defined]
        except ImportError as exc:
            raise ScraplingUnavailableError(
                "scrapling no está instalado; instala las dependencias del crawler."
            ) from exc
    return Fetcher


def _load_selector() -> object | None:
    try:
        from scrapling.parser import Selector
    except ImportError:
        try:
            from scrapling import Selector  # type: ignore[attr-defined]
        except ImportError:
            return None
    return Selector


def _modality(text: str | None) -> Modality | None:
    normalized = unicodedata.normalize("NFKD", text or "")
    lowered = "".join(ch for ch in normalized if not unicodedata.combining(ch)).lower()
    if "remoto" in lowered or "remote" in lowered:
        return "remoto"
    if "hibr" in lowered or "hybrid" in lowered:
        return "hibrido"
    if "presencial" in lowered or "on-site" in lowered or "onsite" in lowered:
        return "presencial"
    return None


def _first_text(node: object, css: str) -> str | None:
    try:
        result = node.css(css)  # type: ignore[attr-defined]
        value = result.get() if hasattr(result, "get") else (result[0] if result else None)
    except Exception:
        return None
    text = str(value).strip() if value else ""
    return text or None


class _FallbackCardParser(HTMLParser):
    """Stdlib fallback used only when scrapling's Selector is unavailable.

    Extracts the same `.job-card` contract that parse_html documents.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.cards: list[dict[str, str]] = []
        self._card: dict[str, str] | None = None
        self._field: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr = dict(attrs)
        classes = (attr.get("class") or "").split()
        if "job-card" in classes:
            self._card = {}
        if self._card is None:
            return
        if tag == "a" and attr.get("href"):
            self._card.setdefault("href", attr["href"] or "")
        if tag == "time" and attr.get("datetime"):
            self._card["posted_at"] = attr["datetime"] or ""
        for field in ("job-title", "company", "location", "modality", "description"):
            if field in classes:
                self._field = field

    def handle_data(self, data: str) -> None:
        if self._card is not None and self._field:
            self._card[self._field] = (self._card.get(self._field, "") + data).strip()

    def handle_endtag(self, tag: str) -> None:
        self._field = None
        if self._card is not None and tag in {"article", "li", "div"}:
            if self._card.get("job-title"):
                self.cards.append(self._card)
            self._card = None


def _parse_with_fallback(html: str, base_url: str) -> list[NormalizedJob]:
    parser = _FallbackCardParser()
    parser.feed(html)
    jobs: list[NormalizedJob] = []
    for card in parser.cards:
        posted = None
        if card.get("posted_at"):
            try:
                posted = datetime.fromisoformat(card["posted_at"]).replace(
                    tzinfo=timezone.utc
                )
            except ValueError:
                posted = None
        jobs.append(
            NormalizedJob(
                url=urljoin(base_url, card.get("href", "")),
                title=card.get("job-title", ""),
                company=card.get("company", ""),
                location=card.get("location") or None,
                modality=_modality(card.get("modality")),
                description=card.get("description", ""),
                source="scrapling",
                posted_at=posted,
            )
        )
    return jobs


class ScraplingPortalAdapter(JobSourceAdapter):
    """Scrapes one Panama portal listing page with the HTTP Fetcher only."""

    name = "scrapling"

    def __init__(self, portal_url: str | None = None) -> None:
        self.portal_url = portal_url

    # -- robots.txt (checked before every fetch, arch. §5) -----------------
    @staticmethod
    def robots_allows(robots_text: str, url: str, user_agent: str = USER_AGENT) -> bool:
        parser = RobotFileParser()
        parser.parse(robots_text.splitlines())
        return parser.can_fetch(user_agent, url)

    def _check_robots_sync(self, url: str) -> None:
        fetcher = _load_fetcher()
        parts = urlsplit(url)
        robots_url = f"{parts.scheme}://{parts.netloc}/robots.txt"
        try:
            response = fetcher.get(robots_url, timeout=15)  # type: ignore[attr-defined]
        except Exception as exc:
            raise RobotsDisallowedError(
                f"No se pudo verificar robots.txt de {parts.netloc}; "
                "fuente descartada por política fail-closed (arquitectura §5)."
            ) from exc
        status = getattr(response, "status", None) or getattr(response, "status_code", 200)
        if isinstance(status, int) and status >= 400:
            raise RobotsDisallowedError(
                f"robots.txt de {parts.netloc} respondió HTTP {status}; "
                "fuente descartada por política fail-closed (arquitectura §5)."
            )
        body = getattr(response, "html_content", None) or getattr(
            response, "body", ""
        )
        text = body.decode("utf-8", "ignore") if isinstance(body, bytes) else str(body)
        if not text.strip():
            raise RobotsDisallowedError(
                f"robots.txt de {parts.netloc} llegó vacío; "
                "fuente descartada por política fail-closed (arquitectura §5)."
            )
        if not self.robots_allows(text, url):
            raise RobotsDisallowedError(
                f"robots.txt de {parts.netloc} no permite {parts.path}; "
                "fuente descartada (arquitectura §5)."
            )

    # -- parsing (offline-testable) ----------------------------------------
    @staticmethod
    def parse_html(html: str, *, base_url: str) -> list[NormalizedJob]:
        """Parse `.job-card` listings from *html* with Scrapling's Selector.

        Card contract: an element with class ``job-card`` containing an
        ``a.job-link[href]``, ``.job-title``, ``.company``, ``.location``,
        ``.modality``, ``.description`` and optionally ``time[datetime]``.
        """
        selector_cls = _load_selector()
        if selector_cls is None:
            return _parse_with_fallback(html, base_url)
        page = selector_cls(content=html, url=base_url)  # type: ignore[operator]
        jobs: list[NormalizedJob] = []
        for card in page.css(".job-card"):
            href = _first_text(card, "a.job-link::attr(href)") or _first_text(
                card, "a::attr(href)"
            )
            title = _first_text(card, ".job-title::text") or _first_text(
                card, "h2::text"
            )
            if not href or not title:
                continue
            raw_date = _first_text(card, "time::attr(datetime)")
            posted = None
            if raw_date:
                try:
                    posted = datetime.fromisoformat(raw_date).replace(
                        tzinfo=timezone.utc
                    )
                except ValueError:
                    posted = None
            jobs.append(
                NormalizedJob(
                    url=urljoin(base_url, href),
                    title=title,
                    company=_first_text(card, ".company::text") or "",
                    location=_first_text(card, ".location::text"),
                    modality=_modality(_first_text(card, ".modality::text")),
                    description=_first_text(card, ".description::text") or "",
                    source="scrapling",
                    posted_at=posted,
                )
            )
        return jobs or _parse_with_fallback(html, base_url)

    # -- live fetch ---------------------------------------------------------
    def _fetch_sync(self, url: str, limit: int) -> list[NormalizedJob]:
        self._check_robots_sync(url)
        fetcher = _load_fetcher()
        response = fetcher.get(url, timeout=30)  # type: ignore[attr-defined]
        body = getattr(response, "html_content", None) or getattr(
            response, "body", ""
        )
        html = body.decode("utf-8", "ignore") if isinstance(body, bytes) else str(body)
        return self.parse_html(html, base_url=url)[:limit]

    async def fetch(
        self, *, query: str, location: str, limit: int
    ) -> list[NormalizedJob]:
        if not self.portal_url:
            raise ValueError(
                "source='scrapling' requiere portal_url (página de listado del portal)."
            )
        return await asyncio.to_thread(self._fetch_sync, self.portal_url, limit)
