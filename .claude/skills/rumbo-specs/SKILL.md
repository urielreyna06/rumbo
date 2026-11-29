---
name: rumbo-specs
description: Use when reading, updating, or tracing Rumbo specifications in specs/ (outcome, architecture, business-rules, api, data-model, acceptance-criteria, ai-log) to keep RF -> issue -> PR traceability intact.
---

# Rumbo Specs

## Source of Truth
- `specs/outcome.md` — problema, objetivos O1–O6 y métricas.
- `specs/architecture.md` — 5 servicios, decisiones de diseño y evaluación Scrapling/JobSpy.
- `specs/business-rules.md` — reglas BR-01..BR-08 y tablas de puntaje 4.5 y 4.6.
- `specs/data-model.md` — 10 tablas PostgreSQL + diagrama ER.
- `specs/api.md` — 17 endpoints `/api/v1` y formato de error `{ "error": { "code", "message" } }`.
- `specs/acceptance-criteria.md` — criterios RF-01..RF-25 y RNF-01..RNF-14 enlazados a suites.
- `specs/ai-log.md` — AI Development Log (una entrada por sesión de agente).

## Rules
1. Never change a public API route, DB column, or BR weight in code without updating its spec in the same PR.
2. Every PR must list the exact `RF-*` / `RNF-*` IDs it satisfies.
3. Keep all specs in clear Spanish.
