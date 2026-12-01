# Historial de cambios

Todos los cambios notables de Rumbo se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).
Según el PRD §7.3, hay un tag `v0.1.0` por módulo (M1–M4) y `v1.0.0` el 13 de diciembre;
este archivo se actualiza en cada tag.

## [Unreleased]

### Added

- Plantillas de issue y pull request alineadas con el PRD §7.3 (`.github/`).
- Workflow de CI con permisos mínimos: typecheck y pruebas con Bun, pytest del crawler cuando está presente y verificación de que `.env` no está en el repositorio (`.github/workflows/ci.yml`).
- **M1–M4 integrados en `main` (PRs #1–#4):** servidor MCP con 9 herramientas (`apps/mcp`), servicio crawler FastAPI con JobSpy/Scrapling HTTP/fixtures Panamá (`services/crawler`), interfaz React 19 + Tailwind v4 con las 6 pantallas (`apps/web`) y API REST `/api/v1` con 17 endpoints + esquema Drizzle de 10 tablas (`apps/api`).
- **Suite determinista `evals/` (PR #5):** 10 CV sintéticos de Panamá y arnés O1/O2/O3 (`bun run evals`).
- **Prueba E2E Playwright (O5):** `playwright.config.ts` y `e2e/rumbo-o5.spec.ts` verificando recorrido completo de 4 columnas del Kanban y BR-06 sobre API + Web reales.
- Lockfile reproducible `bun.lock` y `.dockerignore` en la raíz del monorepo.

### Changed

### Deprecated

### Removed

### Fixed

### Security

## [0.1.0] - 2026-11-29

Versión lista para la Fase 1 (requerimientos, backlog y arquitectura, 28–29 nov): base del repositorio para que `docker compose up` levante los cinco servicios y la decisión D1 de fuente de vacantes quede tomada (PRD §7.1).

### Added

- Estructura del repositorio del PRD §6.4: `apps/` (web, api, mcp), `services/crawler/`, `packages/` (shared, scoring), `evals/`, `specs/` y `.claude/skills/`.
- `docker-compose.yml` con los servicios `db` (PostgreSQL 17), `api` (Bun + Hono), `web` (React + Vite), `mcp` (SDK de MCP) y `crawler` (Python 3.12 + FastAPI).
- Specs iniciales: `specs/outcome.md`, `specs/architecture.md`, `specs/business-rules.md`, `specs/api.md`, `specs/acceptance-criteria.md`, `specs/data-model.md` y `specs/ai-log.md`.
- PRD del proyecto final, `AGENTS.md` y `CLAUDE.md` con las instrucciones compartidas de los agentes.
- `README.md` con arquitectura, inicio rápido y proceso multiagente.

### Security

- `.env` fuera del repositorio (`.gitignore`) y verificación automática en CI (RNF-06); solo `.env.example` se versiona.

[Unreleased]: https://github.com/OWNER/REPO/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/OWNER/REPO/releases/tag/v0.1.0
