"""Offline unit tests for the Rumbo crawler (pytest + FastAPI TestClient).

Covers normalization, BR-07 URL deduplication, BR-08 (max 50 jobs per run
and one run per minute -> 429 CRAWL_RATE_LIMITED), Scrapling HTML parsing
on an offline fixture, and GET /health. No network and no browser binaries.
"""

from __future__ import annotations

import sys
import asyncio
from pathlib import Path
import httpx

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
from app.main import _build_adapter, create_app  # noqa: E402
from app.models import CrawlRequest, NormalizedJob  # noqa: E402
from app.adapters.public_api_adapter import RemotiveAdapter, ArbeitnowAdapter, MultiSourceAdapter  # noqa: E402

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

def test_jobspy_nan_fields_are_empty() -> None:
    job = row_to_job({"job_url": "https://example.com/1", "title": "Analista", "company": "Acme", "is_remote": float("nan"), "location": float("nan"), "job_type": float("nan"), "date_posted": float("nan"), "description": float("nan")})
    assert job.location is None
    assert job.description == ""
    assert job.posted_at is None
    assert job.modality == "presencial"
    assert row_to_job({"job_url": "https://example.com/2", "title": "Dev", "company": "Acme", "is_remote": "nan"}).modality == "presencial"
    assert row_to_job({"job_url": "https://example.com/3", "title": "Dev", "company": "Acme", "is_remote": True}).modality == "remoto"


def test_env_default_multi_uses_injected_adapter(monkeypatch) -> None:
    monkeypatch.setenv("CRAWLER_DEFAULT_SOURCE", "multi")
    response = _client(adapters={"multi": _StubAdapter([_job("https://example.com/1")])}).post("/crawl", json={"query": "Analista"})
    assert response.status_code == 200
    assert response.json()["source"] == "multi"


def test_multi_injected_jobspy_ranks_local_analista_and_survives_failure() -> None:
    class FailingAdapter(_StubAdapter):
        async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
            raise RuntimeError("offline")

    local = _job("https://example.com/local", "Analista de datos", source="indeed", location="Panamá")
    remote = _job("https://example.com/remote", "Software Developer", source="remotive", location="Worldwide")
    fixture = _StubAdapter([])
    multi = MultiSourceAdapter(jobspy=_StubAdapter([local]), remotive=_StubAdapter([remote]), arbeitnow=_StubAdapter([]), fixture=fixture)
    jobs = asyncio.run(multi.fetch(query="Analista", location="Panamá", limit=5))
    assert jobs[0].url == local.url
    assert remote in jobs
    failed = MultiSourceAdapter(jobspy=FailingAdapter([]), remotive=_StubAdapter([remote]), arbeitnow=_StubAdapter([]), fixture=fixture)
    assert remote in asyncio.run(failed.fetch(query="Analista", location="Panamá", limit=5))


def test_multi_starts_all_live_sources_concurrently() -> None:
    async def run() -> None:
        started: set[str] = set()
        ready = asyncio.Event()

        class ConcurrentAdapter(_StubAdapter):
            def __init__(self, name: str) -> None:
                super().__init__([_job(f"https://example.com/{name}", source=name)])
                self.name = name

            async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
                started.add(self.name)
                if len(started) == 3:
                    ready.set()
                await asyncio.wait_for(ready.wait(), timeout=1)
                return await super().fetch(query=query, location=location, limit=limit)

        adapter = MultiSourceAdapter(jobspy=ConcurrentAdapter("indeed"), remotive=ConcurrentAdapter("remotive"), arbeitnow=ConcurrentAdapter("arbeitnow"), fixture=_StubAdapter([]))
        jobs = await adapter.fetch(query="Analista", location="Panamá", limit=5)
        assert len(jobs) == 3

    asyncio.run(run())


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


def _mock_client(payload: dict[str, object], *, status: int = 200) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(
        lambda request: httpx.Response(status, json=payload)
    ))


def test_remotive_normalizes_public_json() -> None:
    async def run() -> list[NormalizedJob]:
        async with _mock_client({"jobs": [{"url": "https://remotive.com/jobs/1", "title": "Junior Developer", "company_name": "Acme", "candidate_required_location": "Worldwide", "description": "<p>Python &amp; SQL</p>", "publication_date": "2026-12-01T10:00:00"}]}) as client:
            return await RemotiveAdapter(client=client).fetch(query="developer", location="Panamá", limit=30)
    jobs = asyncio.run(run())
    assert len(jobs) == 1
    assert jobs[0].source == "remotive"
    assert jobs[0].modality == "remoto"
    assert jobs[0].description == "Python & SQL"
    assert jobs[0].posted_at is not None


def test_arbeitnow_filters_and_normalizes_tech_jobs() -> None:
    rows = [
        {"url": "https://arbeitnow.com/jobs/1", "title": "Software Developer", "company_name": "Acme", "location": "Berlin", "remote": True, "tags": ["Python"], "description": "<p>Build APIs</p>", "created_at": 1796120000},
        {"url": "https://arbeitnow.com/jobs/2", "title": "Sales Developer", "company_name": "Other", "location": "Berlin", "remote": False, "tags": ["Sales"], "description": "Sales"},
    ]
    async def run() -> list[NormalizedJob]:
        async with _mock_client({"data": rows}) as client:
            return await ArbeitnowAdapter(client=client).fetch(query="developer", location="Panamá", limit=30)
    jobs = asyncio.run(run())
    assert len(jobs) == 1
    assert (jobs[0].source, jobs[0].modality, jobs[0].description) == ("arbeitnow", "remoto", "Build APIs")


def test_multi_deduplicates_and_caps_without_fixture_when_live_has_20() -> None:
    remotive = _StubAdapter([_job(f"https://example.com/{i}?utm_source=x", source="remotive") for i in range(20)])
    arbeitnow = _StubAdapter([_job("https://example.com/0", source="arbeitnow"), _job("https://example.com/20", source="arbeitnow")])
    fixture = _StubAdapter([_job("https://fixture.invalid/1")])
    jobs = asyncio.run(MultiSourceAdapter(remotive=remotive, arbeitnow=arbeitnow, fixture=fixture).fetch(query="developer", location="Panamá", limit=30))
    assert len(jobs) == 21
    assert all(job.source != "fixture" for job in jobs)
    capped = asyncio.run(MultiSourceAdapter(remotive=remotive, arbeitnow=arbeitnow, fixture=fixture).fetch(query="developer", location="Panamá", limit=5))
    assert len(capped) == 5


def test_multi_falls_back_when_all_live_sources_error() -> None:
    class FailingAdapter(_StubAdapter):
        async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
            raise httpx.ConnectError("offline")
    multi = MultiSourceAdapter(remotive=FailingAdapter([]), arbeitnow=FailingAdapter([]))
    response = _client(adapters={"multi": multi}).post("/crawl", json={"query": "desarrollador", "source": "multi", "limit": 5})
    body = response.json()
    assert response.status_code == 200
    assert body["fallback_used"] is True
    assert body["source"] == "fixture"
    assert body["returned"] == 5


def test_multi_supplements_sparse_live_results_and_marks_fixture() -> None:
    live = _StubAdapter([_job("https://example.com/1", source="remotive")])
    empty = _StubAdapter([])
    fixture = _StubAdapter([_job("https://example.com/1?utm_source=duplicate"), _job("https://fixture.example/2")])
    multi = MultiSourceAdapter(remotive=live, arbeitnow=empty, fixture=fixture)
    body = _client(adapters={"multi": multi}).post("/crawl", json={"query": "developer", "source": "multi", "limit": 30}).json()
    assert body["source"] == "multi"
    assert body["fallback_used"] is True
    assert body["returned"] == 2
    assert [job["source"] for job in body["jobs"]] == ["remotive", "fixture"]


def test_multi_keeps_successful_source_if_other_errors() -> None:
    class FailingAdapter(_StubAdapter):
        async def fetch(self, *, query: str, location: str, limit: int) -> list[NormalizedJob]:
            raise RuntimeError("offline")
    good = _StubAdapter([_job(f"https://example.com/{i}", source="arbeitnow") for i in range(20)])
    jobs = asyncio.run(MultiSourceAdapter(remotive=FailingAdapter([]), arbeitnow=good).fetch(query="developer", location="Panamá", limit=30))
    assert len(jobs) == 20
    assert all(job.source == "arbeitnow" for job in jobs)


def test_multi_ranks_junior_software_above_senior_and_non_tech() -> None:
    poor = [
        _job("https://example.com/sales", "Sales Director", description="JavaScript CRM", source="remotive"),
        _job("https://example.com/senior", "Senior Software Engineering Director", description="React Python", source="remotive"),
        _job("https://example.com/civil", "Graduate Civil Engineer", description="Construction", source="arbeitnow"),
    ]
    good = [
        _job("https://example.com/frontend", "Junior Frontend Developer", description="React TypeScript", source="arbeitnow"),
        _job("https://example.com/backend", "Entry Level Backend Engineer", description="Python SQL", source="arbeitnow"),
        _job("https://example.com/software", "Software Developer", description="JavaScript", source="arbeitnow"),
    ]
    filler = [_job(f"https://example.com/filler/{i}", "Marketing Specialist", source="remotive") for i in range(18)]
    jobs = asyncio.run(MultiSourceAdapter(remotive=_StubAdapter(poor + filler), arbeitnow=_StubAdapter(good)).fetch(
        query="software developer javascript python react", location="Panama", limit=10
    ))
    assert {job.url for job in jobs[:2]} == {job.url for job in good[:2]}
    assert all(job.url not in {poor[0].url, poor[1].url} for job in jobs[:2])
    assert [job.url for job in jobs].index(good[2].url) < [job.url for job in jobs].index(poor[2].url)
    assert len(jobs) == 10


def test_multi_keeps_onsite_foreign_jobs_below_remote_software_jobs() -> None:
    foreign = _job("https://example.com/foreign", "Software Developer", location="Berlin", modality="presencial")
    remote = _job("https://example.com/remote", "Software Developer", location="Worldwide", modality="remoto")
    filler = [_job(f"https://example.com/{i}", "Software Developer") for i in range(18)]
    jobs = asyncio.run(MultiSourceAdapter(remotive=_StubAdapter([foreign] + filler), arbeitnow=_StubAdapter([remote])).fetch(
        query="software developer javascript python react", location="Panama", limit=21
    ))
    assert jobs.index(remote.model_copy(update={"url": remote.url})) < jobs.index(foreign.model_copy(update={"url": foreign.url}))


def test_arbeitnow_ranks_candidates_after_scanning_full_page() -> None:
    rows = [
        {"url": f"https://arbeitnow.com/jobs/{i}", "title": "Sales Developer", "company_name": "Acme", "tags": ["Sales"]}
        for i in range(30)
    ] + [{"url": "https://arbeitnow.com/jobs/junior", "title": "Junior React Developer", "company_name": "Acme", "tags": ["JavaScript"], "remote": True}]

    async def run() -> list[NormalizedJob]:
        async with _mock_client({"data": rows}) as client:
            return await ArbeitnowAdapter(client=client).fetch(
                query="software developer javascript python react", location="Panama", limit=1
            )

    assert [job.title for job in asyncio.run(run())] == ["Junior React Developer"]


def test_new_sources_are_wired() -> None:
    for source, expected in (("remotive", RemotiveAdapter), ("arbeitnow", ArbeitnowAdapter), ("multi", MultiSourceAdapter)):
        assert isinstance(_build_adapter(CrawlRequest(query="developer", source=source)), expected)


def test_remotive_invalid_schema_falls_back_to_fixture() -> None:
    async def run() -> dict[str, object]:
        async with _mock_client({"jobs": None}) as client:
            response = _client(adapters={"remotive": RemotiveAdapter(client=client)}).post(
                "/crawl", json={"query": "desarrollador", "source": "remotive", "limit": 5}
            )
            assert response.status_code == 200
            return response.json()
    body = asyncio.run(run())
    assert body["fallback_used"] is True
    assert body["source"] == "fixture"


def test_remotive_skips_unsafe_and_malformed_urls() -> None:
    rows = [
        {"url": "javascript:alert(1)", "title": "Developer", "company_name": "Bad"},
        {"url": "https://jobs.example:bad/vacancy", "title": "Developer", "company_name": "Bad"},
        {"url": "https://jobs.example/good", "title": "Developer", "company_name": "Good"},
    ]
    async def run() -> list[NormalizedJob]:
        async with _mock_client({"jobs": rows}) as client:
            return await RemotiveAdapter(client=client).fetch(query="developer", location="Panamá", limit=30)
    assert [job.url for job in asyncio.run(run())] == ["https://jobs.example/good"]
