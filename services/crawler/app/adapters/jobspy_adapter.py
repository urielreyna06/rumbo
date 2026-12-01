"""Indeed Panama adapter backed by python-jobspy (architecture.md §5).

python-jobspy is an optional extra (`pip install rumbo-crawler[jobspy]`).
When it is not installed, fetch() raises JobSpyUnavailableError and the API
layer answers 502 CRAWLER_SOURCE_ERROR; nothing fails at import time.
In Panama, JobSpy only covers Indeed (Glassdoor does not), per arch. §5.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.adapters.base import JobSourceAdapter
from app.models import Modality, NormalizedJob


class JobSpyUnavailableError(RuntimeError):
    """Raised when the optional python-jobspy dependency is not installed."""


def _modality(row: dict[str, Any]) -> Modality:
    if row.get("is_remote"):
        return "remoto"
    job_type = str(row.get("job_type") or "").lower()
    if "hybrid" in job_type or "híbrido" in job_type or "hibrido" in job_type:
        return "hibrido"
    return "presencial"


def _posted_at(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        return datetime.fromisoformat(str(value)).replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def row_to_job(row: dict[str, Any]) -> NormalizedJob:
    """Map one python-jobspy result row to NormalizedJob."""
    return NormalizedJob(
        url=str(row.get("job_url") or row.get("job_url_direct") or ""),
        title=str(row.get("title") or ""),
        company=str(row.get("company") or ""),
        location=str(row.get("location") or "") or None,
        modality=_modality(row),
        description=str(row.get("description") or ""),
        source="indeed",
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

        frame = scrape_jobs(
            site_name=["indeed"],
            search_term=query,
            location=location or "Panama",
            country_indeed="Panama",
            results_wanted=limit,
            hours_old=24 * 30,
        )
        if frame is None or getattr(frame, "empty", True):
            return []
        records: list[dict[str, Any]] = frame.to_dict("records")
        jobs = [row_to_job(row) for row in records if row.get("job_url")]
        return jobs[:limit]
