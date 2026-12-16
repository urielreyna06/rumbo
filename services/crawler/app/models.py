"""Pydantic schemas matching the `job` table in specs/data-model.md."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Modality = Literal["presencial", "hibrido", "remoto"]
SourceName = Literal["fixture", "jobspy", "scrapling", "remotive", "arbeitnow", "multi"]


class CrawlRequest(BaseModel):
    """Body of POST /crawl (specs/api.md §4.10, BR-08)."""

    query: str = Field(min_length=1, max_length=200)
    location: str = Field(default="Panamá", min_length=1, max_length=120)
    source: SourceName | None = None
    # Required only when source == "scrapling": listing page of a Panama portal.
    portal_url: str | None = Field(default=None, max_length=2000)
    # BR-08: never more than 50 jobs per run.
    limit: int = Field(default=50, ge=1, le=50)


class NormalizedJob(BaseModel):
    """Normalized vacancy; one row of the `job` table minus DB-managed fields."""

    url: str = Field(min_length=1)
    title: str = Field(min_length=1)
    company: str = Field(min_length=1)
    location: str | None = None
    modality: Modality | None = None
    description: str = ""
    source: str = Field(min_length=1)
    posted_at: datetime | None = None


class CrawlResponse(BaseModel):
    query: str
    location: str
    source: str
    found: int = Field(ge=0, description="Jobs returned by the source before dedup/cap")
    returned: int = Field(ge=0, description="Jobs after BR-07 dedup and BR-08 cap (<= 50)")
    fallback_used: bool = Field(
        default=False,
        description="True when Panama demo fixtures were returned after live failure or sparse live results (RNF-05)",
    )
    warning: str | None = Field(default=None)
    jobs: list[NormalizedJob] = Field(default_factory=list)
