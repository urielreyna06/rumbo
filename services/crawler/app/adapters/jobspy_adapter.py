"""Indeed Panama adapter backed by python-jobspy (architecture.md §5).

python-jobspy is an optional extra (`pip install rumbo-crawler[jobspy]`).
When it is not installed, fetch() raises JobSpyUnavailableError and the API
layer answers 502 CRAWLER_SOURCE_ERROR; nothing fails at import time.
In Panama, JobSpy only covers Indeed (Glassdoor does not), per arch. §5.
"""

from __future__ import annotations

import asyncio
import math
import os
from datetime import datetime, timezone
from typing import Any

from app.adapters.base import JobSourceAdapter
from app.models import Modality, NormalizedJob


class JobSpyUnavailableError(RuntimeError):
    """Raised when the optional python-jobspy dependency is not installed."""


def _clean_str(value: Any) -> str:
    if value is None or isinstance(value, float) and math.isnan(value):
        return ""
    cleaned = str(value).strip()
    return "" if cleaned.casefold() in ("nan", "none", "nat", "<na>") else cleaned


def _modality(row: dict[str, Any]) -> Modality:
    raw_remote = row.get("is_remote")
    if _clean_str(raw_remote).casefold() in ("true", "1"):
        return "remoto"
    job_type = _clean_str(row.get("job_type")).lower()
    if "hybrid" in job_type or "híbrido" in job_type or "hibrido" in job_type:
        return "hibrido"
    return "presencial"


def _posted_at(value: Any) -> datetime | None:
    if not _clean_str(value):
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        return datetime.fromisoformat(str(value)).replace(tzinfo=timezone.utc)
    except (ValueError, TypeError):
        return None


def row_to_job(row: dict[str, Any]) -> NormalizedJob:
    """Map one python-jobspy result row to NormalizedJob."""
    return NormalizedJob(
        url=_clean_str(row.get("job_url")) or _clean_str(row.get("job_url_direct")),
        title=_clean_str(row.get("title")),
        company=_clean_str(row.get("company")),
        location=_clean_str(row.get("location")) or None,
        modality=_modality(row),
        description=_clean_str(row.get("description")),
        source=_clean_str(row.get("site")).lower() or "indeed",
        posted_at=_posted_at(row.get("date_posted")),
    )


class JobSpyAdapter(JobSourceAdapter):
    name = "jobspy"

    async def fetch(
        self, *, query: str, location: str, limit: int
    ) -> list[NormalizedJob]:
        try:
            from jobspy import scrape_jobs
        except ImportError as exc:
            raise JobSpyUnavailableError(
                "python-jobspy no está instalado; instala el extra 'jobspy' "
                "o usa source='fixture'/'scrapling'."
            ) from exc

        sites = [site.strip() for site in os.getenv("CRAWLER_JOBSPY_SITES", "indeed").split(",") if site.strip()]
        def _run_scrape() -> Any:
            return scrape_jobs(
                site_name=sites or ["indeed"], search_term=query,
                location=_clean_str(location) or "Panama", country_indeed="Panama",
                results_wanted=min(max(1, limit), 50), hours_old=24 * 30,
            )
        frame = await asyncio.wait_for(asyncio.to_thread(_run_scrape), timeout=20.0)
        if frame is None or getattr(frame, "empty", True):
            return []
        records: list[dict[str, Any]] = frame.to_dict("records")
        jobs = [row_to_job(row) for row in records if _clean_str(row.get("job_url")) or _clean_str(row.get("job_url_direct"))]
        return jobs[:limit]
