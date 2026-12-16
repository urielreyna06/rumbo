"""FastAPI entrypoint for the Rumbo crawler service.

Endpoints:
- ``GET /health``: liveness probe (``{"status": "ok"}``).
- ``POST /crawl``: one crawl run (specs/api.md §4.10).

Business rules enforced here:
- BR-07: jobs are deduplicated by canonical URL (first occurrence wins).
- BR-08: at most 50 jobs per run and at most one run per minute; a second
  run inside the window answers ``429 CRAWL_RATE_LIMITED``.

Adapter selection (``CrawlRequest.source``, default ``fixture``):
- ``fixture``: deterministic offline Panama demo dataset (no network).
- ``scrapling``: Scrapling HTTP Fetcher on ``portal_url`` (robots.txt aware).
- ``jobspy``: python-jobspy / Indeed Panama (optional extra).
- ``remotive`` / ``arbeitnow``: public JSON APIs over HTTPS.
- ``multi``: both public APIs; Panama fixtures supplement a sparse result.

Only the HTTP ``Fetcher`` is used; never ``StealthyFetcher`` or browsers.
"""

from __future__ import annotations

import math
import os
import threading
import time
from collections.abc import Callable, Mapping
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app import __version__
from app.adapters.base import JobSourceAdapter, deduplicate_jobs
from app.adapters.fixture_adapter import FixtureJobSourceAdapter
from app.adapters.public_api_adapter import RemotiveAdapter, ArbeitnowAdapter, MultiSourceAdapter
from app.adapters.jobspy_adapter import JobSpyAdapter, JobSpyUnavailableError
from app.adapters.scrapling_adapter import (
    RobotsDisallowedError,
    ScraplingPortalAdapter,
    ScraplingUnavailableError,
)
from app.models import CrawlRequest, CrawlResponse, SourceName

MAX_JOBS_PER_RUN = 50
RATE_LIMIT_SECONDS = 60.0

_SOURCE_ERRORS = (JobSpyUnavailableError, ScraplingUnavailableError, RobotsDisallowedError)


def _error(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
    )


def _env_default_source() -> SourceName:
    value = os.getenv("CRAWLER_DEFAULT_SOURCE", "fixture")
    return value if value in ("fixture", "jobspy", "scrapling", "remotive", "arbeitnow", "multi") else "fixture"


def _build_adapter(payload: CrawlRequest, default_source: SourceName = "fixture") -> JobSourceAdapter:
    """Construct the adapter for one request (scrapling needs its URL)."""
    requested_source = payload.source or default_source
    if requested_source == "scrapling":
        if not payload.portal_url:
            raise ValueError(
                "source='scrapling' requiere portal_url (página de listado del portal)."
            )
        return ScraplingPortalAdapter(portal_url=payload.portal_url)
    if requested_source == "jobspy":
        return JobSpyAdapter()
    if requested_source == "remotive":
        return RemotiveAdapter()
    if requested_source == "arbeitnow":
        return ArbeitnowAdapter()
    if requested_source == "multi":
        return MultiSourceAdapter()
    return FixtureJobSourceAdapter()


class _RateLimiter:
    """One accepted run per window (BR-08), guarded against concurrency."""

    def __init__(self, window_seconds: float, clock: Callable[[], float]) -> None:
        self._window = window_seconds
        self._clock = clock
        self._lock = threading.Lock()
        self._last_run_at: float | None = None

    def acquire(self) -> float | None:
        """Reserve a run slot; return ``Retry-After`` seconds if limited."""
        with self._lock:
            now = self._clock()
            if self._last_run_at is not None:
                elapsed = now - self._last_run_at
                if elapsed < self._window:
                    return max(1, math.ceil(self._window - elapsed))
            self._last_run_at = now
            return None


def create_app(
    *,
    adapters: Mapping[str, JobSourceAdapter] | None = None,
    default_source: SourceName | None = None,
    rate_limit_seconds: float = RATE_LIMIT_SECONDS,
    clock: Callable[[], float] = time.monotonic,
) -> FastAPI:
    """App factory; ``adapters``/``clock`` are injectable for offline tests."""
    app = FastAPI(title="Rumbo Crawler", version=__version__)
    app.state.rate_limiter = _RateLimiter(rate_limit_seconds, clock)
    app.state.adapters = dict(adapters) if adapters is not None else None
    app.state.default_source = default_source or _env_default_source()

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok", "service": "crawler", "version": __version__}

    @app.post("/crawl", response_model=CrawlResponse)
    async def crawl(payload: CrawlRequest, request: Request) -> Any:
        retry_after = request.app.state.rate_limiter.acquire()
        if retry_after is not None:
            response = _error(
                429,
                "CRAWL_RATE_LIMITED",
                "El crawler permite una corrida por minuto (BR-08); inténtalo de nuevo más tarde.",
            )
            response.headers["Retry-After"] = str(retry_after)
            return response

        injected: dict[str, JobSourceAdapter] | None = request.app.state.adapters
        limit = min(payload.limit, MAX_JOBS_PER_RUN)
        fallback_used = False
        warning: str | None = None
        requested_source = payload.source or request.app.state.default_source
        effective_source = requested_source
        try:
            adapter = (
                injected[requested_source]
                if injected is not None and requested_source in injected
                else _build_adapter(payload, requested_source)
            )
            raw_jobs = await adapter.fetch(
                query=payload.query, location=payload.location, limit=limit
            )
        except ValueError as exc:
            return _error(400, "VALIDATION_ERROR", str(exc))
        except Exception as exc:
            if requested_source == "fixture":
                return _error(502, "CRAWLER_SOURCE_ERROR", f"La fuente falló: {exc}")
            # RNF-05: graceful fallback to deterministic Panama demo fixtures
            fallback_adapter = (
                injected["fixture"]
                if injected is not None and "fixture" in injected
                else FixtureJobSourceAdapter()
            )
            raw_jobs = await fallback_adapter.fetch(
                query=payload.query, location=payload.location, limit=limit
            )
            fallback_used = True
            effective_source = "fixture"
            warning = (
                f"Fuente '{requested_source}' no disponible ({exc}); "
                "se devuelven vacantes de demostración de Panamá (RNF-05)."
            )

        # BR-07 dedup by canonical URL + BR-08 hard cap, whatever the source sent.
        jobs = deduplicate_jobs(list(raw_jobs), max_jobs=MAX_JOBS_PER_RUN)[:limit]
        if requested_source == "multi" and any(job.source == "fixture" for job in jobs):
            fallback_used = True
            warning = "Las fuentes públicas devolvieron menos de 20 vacantes; se añadieron vacantes de demostración de Panamá."
        return CrawlResponse(
            query=payload.query,
            location=payload.location,
            source=effective_source,
            found=len(raw_jobs),
            returned=len(jobs),
            fallback_used=fallback_used,
            warning=warning,
            jobs=jobs,
        )

    return app


app = create_app()
