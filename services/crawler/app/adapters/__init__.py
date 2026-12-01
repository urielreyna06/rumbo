"""Job source adapters (architecture.md §5: one adapter per source)."""

from app.adapters.base import JobSourceAdapter, deduplicate_jobs, normalize_url
from app.adapters.fixture_adapter import FixtureJobSourceAdapter

__all__ = [
    "FixtureJobSourceAdapter",
    "JobSourceAdapter",
    "deduplicate_jobs",
    "normalize_url",
]
