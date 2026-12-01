"""Deterministic Panama demo dataset (PRD §8.1): 25 software-dev jobs.

Used for offline tests and as a demo fallback when no live source is
reachable. No network access is ever made here.
"""

from __future__ import annotations

from datetime import datetime, timezone

from app.adapters.base import JobSourceAdapter
from app.models import Modality, NormalizedJob

# (title, company, location, modality, posted day in Dec 2026, skills blurb)
_FIXTURES: list[tuple[str, str, str, Modality, int, str]] = [
    ("Desarrollador Frontend Junior (React)", "TropiPay Labs", "Ciudad de Panamá", "hibrido", 8, "React, TypeScript, Tailwind CSS y consumo de APIs REST."),
    ("Desarrollador Backend Junior (Node.js)", "Banco Cuenca Azul", "Ciudad de Panamá", "hibrido", 8, "Node.js, Hono, PostgreSQL y pruebas automatizadas."),
    ("Desarrollador Full Stack Junior", "Pixel Canal Studio", "Ciudad de Panamá", "remoto", 7, "React, Node.js, TypeScript y Git en equipo ágil."),
    ("Ingeniero de Software Trainee", "Grupo Mareas", "Ciudad de Panamá", "presencial", 7, "Programa trainee: Python, SQL y fundamentos web."),
    ("Desarrollador Python Junior", "DataIstmo", "Ciudad de Panamá", "remoto", 6, "Python, FastAPI, pandas y APIs de datos."),
    ("Desarrollador Web Junior", "Seguros Bahía", "Ciudad de Panamá", "hibrido", 6, "JavaScript, HTML, CSS y mantenimiento de portales."),
    ("QA Automation Junior", "TropiPay Labs", "Ciudad de Panamá", "remoto", 5, "Playwright, pytest y planes de prueba E2E."),
    ("Analista de Datos Junior", "Logística del Puente", "Colón", "hibrido", 5, "SQL, Python, Power BI y reportes operativos."),
    ("Desarrollador Móvil Junior (React Native)", "AppCanal", "Ciudad de Panamá", "remoto", 5, "React Native, TypeScript y publicación en tiendas."),
    ("DevOps Trainee", "Nube Istmeña", "Ciudad de Panamá", "hibrido", 4, "Docker, Linux, CI/CD y monitoreo básico."),
    ("Soporte Técnico TI Nivel 1", "Grupo Mareas", "Ciudad de Panamá", "presencial", 4, "Soporte a usuarios, redes básicas y ticketing."),
    ("Desarrollador Backend (Java / Spring)", "Banco Cuenca Azul", "Ciudad de Panamá", "presencial", 4, "Java, Spring Boot, microservicios y Oracle."),
    ("Desarrollador Frontend (Vue.js)", "Comercio Digital PA", "Ciudad de Panamá", "remoto", 3, "Vue.js, Nuxt, JavaScript y e-commerce."),
    ("Ingeniero de Datos Junior", "DataIstmo", "Ciudad de Panamá", "hibrido", 3, "Python, SQL, ETL y modelado de datos."),
    ("Desarrollador de Software (C# / .NET)", "Seguros Bahía", "David, Chiriquí", "hibrido", 3, "C#, .NET, SQL Server y APIs internas."),
    ("Practicante de Desarrollo de Software", "Universidad Tecnológica Hub", "Ciudad de Panamá", "presencial", 2, "Práctica profesional: Git, JavaScript y Scrum."),
    ("Desarrollador WordPress / Web", "Pixel Canal Studio", "Ciudad de Panamá", "remoto", 2, "WordPress, PHP, HTML y SEO técnico."),
    ("Analista Programador Junior", "Autoridad Digital PA", "Ciudad de Panamá", "presencial", 2, "Análisis, Java, SQL y documentación técnica."),
    ("Desarrollador Backend Junior (Python/Django)", "Fintech Caribe PA", "Ciudad de Panamá", "remoto", 1, "Django, PostgreSQL, Celery e integraciones."),
    ("Frontend Developer (Angular)", "Comercio Digital PA", "Ciudad de Panamá", "hibrido", 1, "Angular, TypeScript, RxJS y pruebas unitarias."),
    ("Ingeniero de Software Junior — Plataforma", "Nube Istmeña", "Ciudad de Panamá", "remoto", 1, "Go, Kubernetes, observabilidad y APIs."),
    ("Desarrollador Junior — Comercio Electrónico", "RetaiLab Panamá", "San Miguelito", "hibrido", 1, "JavaScript, Shopify, integraciones de pago."),
    ("QA Manual Junior", "Fintech Caribe PA", "Ciudad de Panamá", "presencial", 1, "Casos de prueba, regresión y reporte de defectos."),
    ("Desarrollador de Integraciones Junior", "Logística del Puente", "Colón", "presencial", 1, "APIs REST, Python, webhooks y EDI básico."),
    ("Desarrollador Full Stack (TypeScript)", "RetaiLab Panamá", "Ciudad de Panamá", "remoto", 1, "TypeScript, React, Node.js y PostgreSQL."),
]


def _slug(text: str) -> str:
    lowered = text.lower()
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in lowered)
    return "-".join(part for part in cleaned.split("-") if part)


def _build_jobs() -> list[NormalizedJob]:
    jobs: list[NormalizedJob] = []
    for index, (title, company, location, modality, day, blurb) in enumerate(
        _FIXTURES, start=1
    ):
        jobs.append(
            NormalizedJob(
                url=f"https://empleos-fixture.rumbo.pa/vacantes/{index:02d}-{_slug(title)}",
                title=title,
                company=company,
                location=location,
                modality=modality,
                description=(
                    f"{title} en {company} ({location}, modalidad {modality}). "
                    f"Requisitos: {blurb} Se ofrece contrato formal y beneficios de ley en Panamá."
                ),
                source="fixture",
                posted_at=datetime(2026, 12, day, 9, 0, tzinfo=timezone.utc),
            )
        )
    return jobs


FIXTURE_JOBS: list[NormalizedJob] = _build_jobs()


class FixtureJobSourceAdapter(JobSourceAdapter):
    name = "fixture"

    async def fetch(
        self, *, query: str, location: str, limit: int
    ) -> list[NormalizedJob]:
        tokens = [t for t in query.lower().replace(",", " ").split() if len(t) > 2]
        if tokens:
            matched = [
                job
                for job in FIXTURE_JOBS
                if any(
                    token in f"{job.title} {job.description}".lower()
                    for token in tokens
                )
            ]
            # Demo fallback: an unmatched query still shows the Panama dataset.
            selected = matched or FIXTURE_JOBS
        else:
            selected = FIXTURE_JOBS
        return [job.model_copy() for job in selected[:limit]]
