"""Adapter interface plus BR-07 URL normalization / deduplication helpers."""

from __future__ import annotations

import re
from abc import ABC, abstractmethod
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from app.models import NormalizedJob

_TRACKING_PARAMS = frozenset(
    {
        "fbclid",
        "gclid",
        "mc_cid",
        "mc_eid",
        "ref",
        "referrer",
        "source",
        "trk",
    }
)
_DEFAULT_PORTS = {"http": 80, "https": 443}


def normalize_url(url: str) -> str:
    """Canonical form of a job URL; a vacancy is identified by it (BR-07).

    Lowercases scheme/host, drops the fragment, tracking parameters and the
    default port, sorts the remaining query and strips a trailing slash.
    """
    parts = urlsplit(url.strip())
    scheme = (parts.scheme or "https").lower()
    host = (parts.hostname or "").lower()
    port = parts.port
    netloc = host
    if port and port != _DEFAULT_PORTS.get(scheme):
        netloc = f"{host}:{port}"
    path = re.sub(r"/+$", "", parts.path) or "/"
    query_items = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if not key.lower().startswith("utm_") and key.lower() not in _TRACKING_PARAMS
    ]
    query = urlencode(sorted(query_items))
    return urlunsplit((scheme, netloc, path, query, ""))


def normalize_job(job: NormalizedJob) -> NormalizedJob:
    """Return a copy of *job* with a canonical URL and trimmed text fields."""
    return job.model_copy(
        update={
            "url": normalize_url(job.url),
            "title": " ".join(job.title.split()),
            "company": " ".join(job.company.split()),
            "description": " ".join(job.description.split()),
            "location": " ".join(job.location.split()) if job.location else None,
        }
    )


def deduplicate_jobs(
    jobs: list[NormalizedJob], *, max_jobs: int | None = None
) -> list[NormalizedJob]:
    """Normalize, drop repeated URLs keeping the first occurrence (BR-07),
    and optionally cap the result (BR-08, ``max_jobs=50``)."""
    seen: set[str] = set()
    unique: list[NormalizedJob] = []
    for job in jobs:
        normalized = normalize_job(job)
        if normalized.url in seen:
            continue
        seen.add(normalized.url)
        unique.append(normalized)
        if max_jobs is not None and len(unique) >= max_jobs:
            break
    return unique


class JobSourceAdapter(ABC):
    """One adapter per source; every adapter yields NormalizedJob (arch. §5)."""

    name: str = "base"

    @abstractmethod
    async def fetch(
        self, *, query: str, location: str, limit: int
    ) -> list[NormalizedJob]:
        """Return up to *limit* normalized jobs for *query* in *location*."""
        raise NotImplementedError
