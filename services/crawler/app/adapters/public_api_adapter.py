"""Async adapters for public JSON job APIs. No browser or HTML crawling."""

from __future__ import annotations

import html
import re
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.adapters.base import JobSourceAdapter, deduplicate_jobs
from app.adapters.fixture_adapter import FixtureJobSourceAdapter
from app.models import NormalizedJob

REMOTIVE_URL = "https://remotive.com/api/remote-jobs"
ARBEITNOW_URL = "https://www.arbeitnow.com/api/job-board-api"
HTTP_TIMEOUT_SECONDS = 15.0
MAX_JOBS = 50
MIN_LIVE_JOBS = 20
ROLE_TERMS = ("software", "developer", "programmer", "frontend", "front end", "backend", "back end", "fullstack", "full stack", "web developer", "qa", "test automation")
STACK_TERMS = ("python", "javascript", "typescript", "node", "react", "sql")
JUNIOR_TERMS = ("junior", "jr", "entry level", "entry-level", "associate", "trainee", "graduate", "intern")
SENIOR_TERMS = ("senior", "sr", "lead", "principal", "staff", "director", "head of", "vice president", "vp", "manager")
NON_SOFTWARE_TERMS = ("sales", "business development", "marketing", "recruit", "human resources", "legal", "medical", "nurse", "customer service", "content", "account executive", "office assistant")


def _has_term(text: str, term: str) -> bool:
    return re.search(rf"(?<!\w){re.escape(term)}(?!\w)", text) is not None


def _relevance_score(job: NormalizedJob, query: str) -> int:
    """Rank job titles for a junior software applicant; description is supporting evidence."""
    title = job.title.casefold().replace("-", " ")
    description = job.description.casefold()
    query_terms = {term for term in STACK_TERMS if _has_term(query.casefold(), term)}
    is_software = any(_has_term(title, term) for term in ROLE_TERMS)
    score = 80 if is_software else -80
    score += 15 * sum(_has_term(title, term) for term in STACK_TERMS)
    score += 3 * sum(_has_term(description, term) for term in query_terms)
    score += 8 * sum(_has_term(title, term) for term in query_terms)
    if any(_has_term(title, term) for term in JUNIOR_TERMS):
        score += 55
    if any(_has_term(title, term) for term in SENIOR_TERMS):
        score -= 130
    if any(_has_term(title, term) for term in NON_SOFTWARE_TERMS):
        score -= 150
    location = (job.location or "").casefold()
    if any(term in location for term in ("united states only", "usa only", "us only", "europe only", "emea only")):
        score -= 50
    if job.modality == "presencial" and location and not any(term in location for term in ("panama", "panamá")):
        score -= 100
    return score


def _rank_jobs(jobs: list[NormalizedJob], query: str, limit: int) -> list[NormalizedJob]:
    return sorted(jobs, key=lambda job: (-_relevance_score(job, query), job.url))[:limit]


def _plain_text(value: Any) -> str:
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", str(value or ""))).split())


def _date(value: Any) -> datetime | None:
    if value is None or value == "":
        return None
    try:
        if isinstance(value, (int, float)):
            return datetime.fromtimestamp(value, tz=timezone.utc)
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except (ValueError, OverflowError, TypeError):
        return None


def _valid_url(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    try:
        parts = urlsplit(value)
        return parts.scheme in ("http", "https") and bool(parts.hostname) and (parts.port is None or parts.port > 0)
    except ValueError:
        return False


class PublicApiResponseError(RuntimeError):
    """The upstream API returned unusable data."""


async def _get_json(url: str, params: dict[str, str | int], client: httpx.AsyncClient | None) -> dict[str, Any]:
    if client is None:
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS) as owned_client:
            response = await owned_client.get(url, params=params)
    else:
        response = await client.get(url, params=params)
    response.raise_for_status()
    try:
        data = response.json()
    except ValueError as exc:
        raise PublicApiResponseError("La API pública devolvió JSON inválido.") from exc
    if not isinstance(data, dict):
        raise PublicApiResponseError("La API pública devolvió JSON inválido.")
    return data


class RemotiveAdapter(JobSourceAdapter):
    name = "remotive"

    def __init__(self, client: httpx.AsyncClient | None = None) -> None:
        self._client = client

    async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
        # The public API search is a phrase filter; the whole profile query is too restrictive.
        search = "developer" if "developer" in query.casefold().split() else "software"
        data = await _get_json(REMOTIVE_URL, {"category": "software-dev", "search": search, "limit": MAX_JOBS}, self._client)
        rows = data.get("jobs")
        if not isinstance(rows, list):
            raise PublicApiResponseError("Remotive no devolvió una lista de vacantes.")
        jobs = [NormalizedJob(
            url=row["url"], title=_plain_text(row["title"]),
            company=_plain_text(row["company_name"]),
            location=_plain_text(row.get("candidate_required_location")) or None,
            modality="remoto", description=_plain_text(row.get("description")),
            source=self.name, posted_at=_date(row.get("publication_date")),
        ) for row in rows if isinstance(row, dict) and _valid_url(row.get("url")) and all(row.get(key) for key in ("title", "company_name"))]
        return _rank_jobs(jobs, query, min(limit, MAX_JOBS))


class ArbeitnowAdapter(JobSourceAdapter):
    name = "arbeitnow"

    def __init__(self, client: httpx.AsyncClient | None = None) -> None:
        self._client = client

    async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
        data = await _get_json(ARBEITNOW_URL, {}, self._client)
        rows = data.get("data")
        if not isinstance(rows, list):
            raise PublicApiResponseError("Arbeitnow no devolvió una lista de vacantes.")
        jobs: list[NormalizedJob] = []
        for row in rows:
            if not isinstance(row, dict) or not _valid_url(row.get("url")) or not all(row.get(key) for key in ("title", "company_name")):
                continue
            tags = row.get("tags") if isinstance(row.get("tags"), list) else []
            searchable = f"{row['title']} {' '.join(str(tag) for tag in tags)}".casefold()
            if any(_has_term(str(row["title"]).casefold(), term) for term in NON_SOFTWARE_TERMS):
                continue
            if not any(_has_term(searchable, term) for term in ROLE_TERMS + STACK_TERMS + ("engineer",)):
                continue
            jobs.append(NormalizedJob(
                url=row["url"], title=_plain_text(row["title"]),
                company=_plain_text(row["company_name"]),
                location=_plain_text(row.get("location")) or None,
                modality="remoto" if row.get("remote") is True else "presencial",
                description=_plain_text(row.get("description")),
                source=self.name, posted_at=_date(row.get("created_at")),
            ))
        return _rank_jobs(jobs, query, min(limit, MAX_JOBS))


class MultiSourceAdapter(JobSourceAdapter):
    name = "multi"

    def __init__(
        self, remotive: JobSourceAdapter | None = None,
        arbeitnow: JobSourceAdapter | None = None,
        fixture: JobSourceAdapter | None = None,
    ) -> None:
        self._live = (remotive or RemotiveAdapter(), arbeitnow or ArbeitnowAdapter())
        self._fixture = fixture or FixtureJobSourceAdapter()

    async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
        cap = min(limit, MAX_JOBS)
        live_jobs: list[NormalizedJob] = []
        errors: list[Exception] = []
        for adapter in self._live:
            try:
                live_jobs.extend(await adapter.fetch(query=query, location=location, limit=MAX_JOBS))
            except Exception as exc:
                errors.append(exc)
        if len(errors) == len(self._live):
            raise RuntimeError("Remotive y Arbeitnow no están disponibles.") from errors[0]
        unique_live = deduplicate_jobs(live_jobs)
        if len(unique_live) < MIN_LIVE_JOBS:
            fixture_jobs = await self._fixture.fetch(query=query, location=location, limit=MAX_JOBS)
            return _rank_jobs(deduplicate_jobs(unique_live + fixture_jobs), query, cap)
        return _rank_jobs(unique_live, query, cap)
