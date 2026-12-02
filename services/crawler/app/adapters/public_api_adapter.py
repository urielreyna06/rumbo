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
TECH_TERMS = frozenset(("software", "developer", "engineer", "programmer", "frontend", "backend", "full stack", "python", "javascript", "typescript", "devops", "data", "it ", "tech"))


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
        data = await _get_json(REMOTIVE_URL, {"category": "software-dev", "search": query, "limit": min(limit, MAX_JOBS)}, self._client)
        rows = data.get("jobs")
        if not isinstance(rows, list):
            raise PublicApiResponseError("Remotive no devolvió una lista de vacantes.")
        return [NormalizedJob(
            url=row["url"], title=_plain_text(row["title"]),
            company=_plain_text(row["company_name"]),
            location=_plain_text(row.get("candidate_required_location")) or None,
            modality="remoto", description=_plain_text(row.get("description")),
            source=self.name, posted_at=_date(row.get("publication_date")),
        ) for row in rows[:min(limit, MAX_JOBS)] if isinstance(row, dict) and _valid_url(row.get("url")) and all(row.get(key) for key in ("title", "company_name"))]


class ArbeitnowAdapter(JobSourceAdapter):
    name = "arbeitnow"

    def __init__(self, client: httpx.AsyncClient | None = None) -> None:
        self._client = client

    async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
        data = await _get_json(ARBEITNOW_URL, {}, self._client)
        rows = data.get("data")
        if not isinstance(rows, list):
            raise PublicApiResponseError("Arbeitnow no devolvió una lista de vacantes.")
        tokens = query.casefold().split()
        jobs: list[NormalizedJob] = []
        for row in rows:
            if not isinstance(row, dict) or not _valid_url(row.get("url")) or not all(row.get(key) for key in ("title", "company_name")):
                continue
            tags = row.get("tags") if isinstance(row.get("tags"), list) else []
            searchable = f"{row['title']} {' '.join(str(tag) for tag in tags)}".casefold()
            if "sales developer" in searchable or "business developer" in searchable:
                continue
            if not any(term in searchable for term in TECH_TERMS) or not all(token in searchable for token in tokens):
                continue
            jobs.append(NormalizedJob(
                url=row["url"], title=_plain_text(row["title"]),
                company=_plain_text(row["company_name"]),
                location=_plain_text(row.get("location")) or None,
                modality="remoto" if row.get("remote") is True else "presencial",
                description=_plain_text(row.get("description")),
                source=self.name, posted_at=_date(row.get("created_at")),
            ))
            if len(jobs) >= min(limit, MAX_JOBS):
                break
        return jobs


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
            return deduplicate_jobs(unique_live + fixture_jobs, max_jobs=cap)
        return unique_live[:cap]
