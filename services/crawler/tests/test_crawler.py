"""Offline unit tests for the Rumbo crawler (pytest + FastAPI TestClient).

Covers normalization, BR-07 URL deduplication, BR-08 (max 50 jobs per run
and one run per minute -> 429 CRAWL_RATE_LIMITED), Scrapling HTML parsing
on an offline fixture, and GET /health. No network and no browser binaries.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from app.adapters.base import (  # noqa: E402
    deduplicate_jobs,
    normalize_job,
    normalize_url,
)
from app.adapters.fixture_adapter import FIXTURE_JOBS, FixtureJobSourceAdapter  # noqa: E402
from app.adapters.jobspy_adapter import row_to_job  # noqa: E402
from app.adapters.scrapling_adapter import ScraplingPortalAdapter  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import NormalizedJob  # noqa: E402

PORTAL_HTML = """
<html><body>
  <article class="job-card">
    <a class="job-link" href="/vacantes/101?utm_source=portal">ver</a>
    <h2 class="job-title">  Desarrollador Python Junior </h2>
    <span class="company">DataIstmo</span>
    <span class="location">Ciudad de Panamá</span>
    <span class="modality">Remoto</span>
    <p class="description">Python, FastAPI y SQL.</p>
    <time datetime="2026-12-08T09:00:00"></time>
  </article>
  <article class="job-card">
    <a class="job-link" href="https://empleos.example.pa/vacantes/102">ver</a>
    <h2 class="job-title">QA Automation Junior</h2>
    <span class="company">TropiPay Labs</span>
    <span class="location">Colón</span>
    <span class="modality">Híbrido</span>
    <p class="description">Playwright y pytest.</p>
  </article>
</body></html>
"""


def _job(url: str, title: str = "Dev Junior", **overrides: object) -> NormalizedJob:
    fields: dict[str, object] = {
        "url": url,
        "title": title,
        "company": "DataIstmo",
        "location": "Ciudad de Panamá",
        "modality": "remoto",
        "description": "Python y FastAPI.",
        "source": "fixture",
    }
    fields.update(overrides)
    return NormalizedJob(**fields)  # type: ignore[arg-type]


class _StubAdapter:
    """In-memory adapter returning a fixed list, however large."""

    name = "fixture"

    def __init__(self, jobs: list[NormalizedJob]) -> None:
        self._jobs = jobs

    async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
        return list(self._jobs)


def _client(**kwargs: object) -> TestClient:
    return TestClient(create_app(**kwargs))  # type: ignore[arg-type]


# -- GET /health -----------------------------------------------------------


def test_health_returns_ok() -> None:
    response = _client().get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


# -- Normalization -----------------------------------------------------------


def test_normalize_url_canonicalizes_tracking_fragment_port_and_order() -> None:
    messy = "HTTPS://Empleos.Example.PA:443/vacantes/1/?b=2&utm_source=x&a=1#detalle"
    assert normalize_url(messy) == "https://empleos.example.pa/vacantes/1?a=1&b=2"


def test_normalize_job_trims_and_collapses_whitespace() -> None:
    job = _job(
        "https://example.pa/vacantes/1/",
        title="  Dev   Python  ",
        company=" DataIstmo ",
        description=" Python\n  y  SQL ",
    )
    normalized = normalize_job(job)
    assert normalized.url == "https://example.pa/vacantes/1"
    assert normalized.title == "Dev Python"
    assert normalized.company == "DataIstmo"
    assert normalized.description == "Python y SQL"
    # Immutability: the input job is untouched.
    assert job.title == "  Dev   Python  "


# -- BR-07: deduplication by URL --------------------------------------------


def test_deduplicate_jobs_keeps_first_per_canonical_url() -> None:
    jobs = [
        _job("https://example.pa/vacantes/1?utm_campaign=x", title="Primera"),
        _job("https://EXAMPLE.pa/vacantes/1/#frag", title="Duplicada"),
        _job("https://example.pa/vacantes/2", title="Otra"),
    ]
    unique = deduplicate_jobs(jobs)
    assert [job.title for job in unique] == ["Primera", "Otra"]


def test_crawl_deduplicates_urls_from_source() -> None:
    stub = _StubAdapter(
        [
            _job("https://example.pa/vacantes/1?utm_source=a", title="Primera"),
            _job("https://example.pa/vacantes/1", title="Duplicada"),
            _job("https://example.pa/vacantes/2", title="Otra"),
        ]
    )
    response = _client(adapters={"fixture": stub}).post(
        "/crawl", json={"query": "python"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["found"] == 3
    assert body["returned"] == 2
    assert [job["title"] for job in body["jobs"]] == ["Primera", "Otra"]


# -- BR-08: max 50 per run + one run per minute -------------------------------


def test_crawl_caps_result_at_50_jobs() -> None:
    stub = _StubAdapter(
        [_job(f"https://example.pa/vacantes/{i}") for i in range(60)]
    )
    response = _client(adapters={"fixture": stub}).post(
        "/crawl", json={"query": "python"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["found"] == 60
    assert body["returned"] == 50
    assert len(body["jobs"]) == 50


def test_crawl_rejects_limit_above_50() -> None:
    response = _client().post("/crawl", json={"query": "python", "limit": 51})
    assert response.status_code == 422


def test_second_run_within_a_minute_is_rate_limited() -> None:
    client = _client()
    first = client.post("/crawl", json={"query": "python"})
    assert first.status_code == 200

    second = client.post("/crawl", json={"query": "python"})
    assert second.status_code == 429
    assert second.json() == {
        "error": {
            "code": "CRAWL_RATE_LIMITED",
            "message": second.json()["error"]["message"],
        }
    }
    assert second.json()["error"]["message"]
    assert 1 <= int(second.headers["Retry-After"]) <= 60


def test_rate_limit_is_scoped_per_app_instance() -> None:
    assert _client().post("/crawl", json={"query": "python"}).status_code == 200
    assert _client().post("/crawl", json={"query": "python"}).status_code == 200


# -- POST /crawl with the fixture adapter (default, offline demo) -------------


def test_crawl_defaults_to_fixture_and_returns_normalized_jobs() -> None:
    response = _client().post(
        "/crawl", json={"query": "desarrollador python", "location": "Panamá"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "fixture"
    assert body["returned"] == len(body["jobs"]) > 0
    assert body["returned"] <= 50
    urls = [job["url"] for job in body["jobs"]]
    assert len(urls) == len(set(urls))
    assert all(job["title"] and job["company"] for job in body["jobs"])


def test_crawl_respects_requested_limit() -> None:
    response = _client().post("/crawl", json={"query": "desarrollador", "limit": 5})
    assert response.status_code == 200
    assert response.json()["returned"] == 5


# -- Fixture adapter ------------------------------------------------------------


async def _fetch_fixture() -> list[NormalizedJob]:
    return await FixtureJobSourceAdapter().fetch(
        query="python", location="Panamá", limit=50
    )


def test_fixture_dataset_is_deterministic_and_capped_by_limit() -> None:
    import asyncio

    jobs = asyncio.run(_fetch_fixture())
    assert 0 < len(jobs) <= len(FIXTURE_JOBS)
    assert all(job.source == "fixture" for job in jobs)
    assert jobs[0].url.startswith("https://empleos-fixture.rumbo.pa/vacantes/")


# -- Scrapling adapter: offline HTML parsing -------------------------------------


def test_scrapling_parse_html_extracts_job_cards() -> None:
    jobs = ScraplingPortalAdapter.parse_html(
        PORTAL_HTML, base_url="https://empleos.example.pa/buscar?q=python"
    )
    assert len(jobs) == 2

    first, second = jobs
    assert first.url == "https://empleos.example.pa/vacantes/101?utm_source=portal"
    assert first.title == "Desarrollador Python Junior"
    assert first.company == "DataIstmo"
    assert first.location == "Ciudad de Panamá"
    assert first.modality == "remoto"
    assert first.description == "Python, FastAPI y SQL."
    assert first.source == "scrapling"
    assert first.posted_at is not None and first.posted_at.year == 2026

    assert second.url == "https://empleos.example.pa/vacantes/102"
    assert second.modality == "hibrido"
    assert second.posted_at is None


def test_scrapling_parse_html_skips_cards_without_title_or_link() -> None:
    html = '<article class="job-card"><span class="company">X</span></article>'
    assert ScraplingPortalAdapter.parse_html(html, base_url="https://e.pa/") == []


def test_scrapling_source_without_portal_url_is_a_validation_error() -> None:
    response = _client().post("/crawl", json={"query": "python", "source": "scrapling"})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_scrapling_robots_txt_can_disallow_a_path() -> None:
    robots = "User-agent: *\nDisallow: /vacantes/\n"
    assert not ScraplingPortalAdapter.robots_allows(
        robots, "https://empleos.example.pa/vacantes/1"
    )
    assert ScraplingPortalAdapter.robots_allows(
        robots, "https://empleos.example.pa/buscar"
    )


# -- JobSpy adapter: pure row mapping (no jobspy install needed) -----------------


def test_jobspy_row_to_job_maps_indeed_row() -> None:
    job = row_to_job(
        {
            "job_url": "https://pa.indeed.com/viewjob?jk=123",
            "title": "Desarrollador Backend Junior",
            "company": "Banco Cuenca Azul",
            "location": "Ciudad de Panamá, Panamá",
            "is_remote": True,
            "description": "Node.js y PostgreSQL.",
            "date_posted": "2026-12-05",
        }
    )
    assert job.url == "https://pa.indeed.com/viewjob?jk=123"
    assert job.title == "Desarrollador Backend Junior"
    assert job.modality == "remoto"
    assert job.source == "indeed"
    assert job.posted_at is not None and job.posted_at.day == 5


def test_scrapling_robots_txt_fails_closed_on_fetch_error(monkeypatch) -> None:
    import pytest
    from app.adapters import scrapling_adapter as mod

    class _FailingFetcher:
        @staticmethod
        def get(_url: str, timeout: int = 15):
            raise ConnectionError("network down")

    monkeypatch.setattr(mod, "_load_fetcher", lambda: _FailingFetcher)
    adapter = ScraplingPortalAdapter(portal_url="https://empleos.example.pa/buscar")
    with pytest.raises(mod.RobotsDisallowedError):
        adapter._check_robots_sync("https://empleos.example.pa/buscar")


def test_crawl_falls_back_to_panama_fixtures_when_live_source_fails() -> None:
    from app.adapters.base import JobSourceAdapter

    class _FailingAdapter(JobSourceAdapter):
        name = "scrapling"

        async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
            raise RuntimeError("portal unavailable")

    client = _client(adapters={"scrapling": _FailingAdapter()})
    response = client.post(
        "/crawl",
        json={
            "query": "python",
            "source": "scrapling",
            "portal_url": "https://empleos.example.pa/buscar",
            "limit": 5,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["fallback_used"] is True
    assert body["source"] == "fixture"
    assert body["warning"] is not None
    assert body["returned"] == 5
