# Historial de cambios

Todos los cambios notables de Rumbo se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).
Según el PRD §7.3, hay un tag `v0.1.0` por módulo (M1–M4) y `v1.0.0` el 13 de diciembre;
este archivo se actualiza en cada tag.

## [Unreleased]

### Added

### Changed

### Deprecated

### Removed

### Fixed

### Security

## [1.3.0] - 2026-12-29

Versión final presentada en la defensa del 16 de diciembre (`eb7eaf4`).

### Added

- **Acceso con Clerk (F-01):** página de inicio, inicio de sesión, registro y onboarding de cuatro pasos. Viene desactivado; se activa con `AUTH_ENABLED` y `VITE_AUTH_ENABLED`. Sin él, Rumbo sigue funcionando con el usuario local.
- **Datos separados por usuario:** la migración `0004` agrega `user_id` y asigna los datos existentes al usuario local. La API firma con HMAC las peticiones al servidor MCP para identificar a cada usuario.
- **Evaluación v2:** hallazgos en acordeón con resumen y panel lateral, y registro de la versión del CV en la que se aplicó cada mejora (migración `0005`).
- **Exportación del CV:** plantilla editorial para PDF con vista previa, desde Perfil y Evaluación ([#57](https://github.com/urielreyna06/rumbo/issues/57)).
- **Carga del CV:** arrastrar y soltar durante el onboarding ([#53](https://github.com/urielreyna06/rumbo/issues/53)).
- Pantalla de carga animada y preguntas frecuentes en acordeón.

### Changed

- **Radar:** Docker Compose consulta fuentes en vivo de forma predeterminada (`CRAWLER_DEFAULT_SOURCE=multi`, con Indeed mediante JobSpy). Las vacantes se muestran de 10 en 10 y sus descripciones tienen subtítulos y viñetas ([#62](https://github.com/urielreyna06/rumbo/issues/62)).
- Onboarding en dos columnas, modo claro más tenue y transiciones más suaves ([#55](https://github.com/urielreyna06/rumbo/issues/55), [#60](https://github.com/urielreyna06/rumbo/issues/60), [#61](https://github.com/urielreyna06/rumbo/issues/61)).
- `/health` distingue los servicios sin configurar con el estado `not_configured` ([#56](https://github.com/urielreyna06/rumbo/issues/56)).

### Fixed

- El acceso con Clerk funciona en la imagen web de producción: `VITE_AUTH_ENABLED` se resuelve al compilar.
- Los hallazgos aplicados conservan su estado entre versiones del CV y al recargar.
- El crawler limpia los valores vacíos (`NaN`) que devuelve JobSpy.
- Los errores de acceso con Google y otros proveedores se muestran en español ([#52](https://github.com/urielreyna06/rumbo/issues/52)).
- Las pruebas de Bun ya no cargan el `.env` local.

## [1.2.10] - 2026-12-13

### Fixed

- La revisión adversarial del CV funciona con DeepSeek sin invocar herramientas MCP. El revisor acepta respuestas JSON con formato adicional y sigue descartando citas que no aparecen en el CV ([PR #48](https://github.com/urielreyna06/rumbo/pull/48)).
- Si el proveedor tarda demasiado o devuelve una respuesta inválida, Evaluación conserva el puntaje orientativo, indica la causa y muestra hallazgos deterministas con citas verificadas. La API identifica ese resultado con `ai_mode=fallback`.
- El servidor admite peticiones de hasta 60 segundos de inactividad y la llamada al modelo tiene un límite de 25 segundos.

## [1.2.9] - 2026-12-13

### Added

- **Soporte multiproveedor LLM (`apps/api/src/services/llm.ts`, PR #44):** además de Anthropic (`ANTHROPIC_API_KEY`), Rumbo ahora soporta cualquier proveedor OpenAI-compatible (`/v1/chat/completions`) incluyendo **DeepSeek** (`DEEPSEEK_API_KEY`), **Google Gemini** (`GEMINI_API_KEY`), **Groq** (`GROQ_API_KEY`), **OpenRouter** (`OPENROUTER_API_KEY`), **OpenAI** (`OPENAI_API_KEY`) y **Ollama local** (`AI_PROVIDER=ollama`, costo $0), con traducción completa de herramientas MCP y overrides `AI_PROVIDER` / `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`.

### Fixed

- **Docker web (PR #45):** `apps/web/Dockerfile` instala los workspaces de Bun (mismo patrón que `apps/api`) para que `@rumbo/shared` resuelva; antes `docker compose up --build` fallaba con `TS2307` al construir la imagen `web` (regresión desde `v1.2.5`, `599a29e`).

## [1.2.8] - 2026-12-04

### Fixed

- **Radar (`#39`, PR #43):** previene pantalla blanca cuando existen vacantes sin CV activo (`j.match === null`) y mantiene visibles vacantes con `modality: null`.
- **Tablero (`#35`, PR #43):** conecta `FollowUpModal` (HU-08) desde cada tarjeta del Kanban con botón accesible «Seguimiento» (`auto_send: false`, BR-06).
- **Evaluación (`#36`, PR #43):** `GET /api/v1/cv/versions` incluye `text` para habilitar el comparador real `VersionDiff` (`v1 → v2`, HU-03).
- **Inicio (`#40`, PR #43):** «Probar con CV de ejemplo» sirve `apps/web/public/demo-cv-daniela-rios.pdf` (`HTTP 201`) en lugar de enviar bytes inválidos (`415`).
- **Privacidad (`#41`, PR #43):** `DELETE /api/v1/me/data` limpia búsquedas guardadas y sesiones de entrevista en memoria e invalida la caché de Radar en frontend.
- **Ajustes (`#42`, PR #43):** `GET /api/v1/health` calcula `requests` y `breakdown` reales desde `aiCall`; `Ajustes.tsx` elimina cifras/textos demo y muestra los 5 servicios (API, DB, MCP, Crawler, IA).
- **API Perfil (`#37`, PR #43):** `PATCH /api/v1/cv/current/profile` valida `[corchetes]` (`422 PENDING_PLACEHOLDERS`, BR-01) y recalcula ATS (`saveScore`).
- **API Contratos (`#38`, PR #43):** `GET /api/v1/jobs` incluye `description`, `GET /api/v1/applications` devuelve `match_score` + `events` ordenados, y `Radar.tsx` deriva la sugerencia del perfil activo.

## [1.2.5] - 2026-12-02

### Added

- **HU-08 (`#18`, PR #29):** recordatorios de seguimiento y borradores de correo copiables ES/EN (`POST /api/v1/applications/:id/followup-draft`, `0003_followups_and_saved_searches.sql`, `FollowUpModal.tsx`, aviso en `Inicio.tsx`) con `auto_send: false` (BR-06).
- **HU-09 (`#19`, PR #28):** exportación de CV limpio para imprimir/PDF (`@media print`) y portafolio HTML autocontenido 100 % offline (`apps/web/src/lib/exportHtml.ts`, botones en `Perfil.tsx`, anti-XSS, BR-01).
- **HU-10 (`#20`, PR #30):** búsquedas programadas opt-in en Radar (`GET/PUT /api/v1/saved-searches`, `savedSearch.ts`, `SavedSearchToggle.tsx`) desactivadas por defecto y respetando BR-07/BR-08.

## [1.2.0] - 2026-12-02

### Added

- **HU-05 (`#15`, PR #26):** adaptador de CV por vacante (`POST /api/v1/jobs/:id/tailor`, `apps/api/src/services/tailor.ts`, `TailorModal.tsx` en Radar) respetando BR-01/BR-02 y bloqueo de `[corchetes]`.
- **HU-06 (`#16`, PR #25):** versión del CV en inglés (`POST /api/v1/cv/current/translate`, `apps/api/src/services/translate.ts`, `EnglishCvModal.tsx` en Perfil) preservando fechas y empresas exactas sin sobrescribir el CV en español.
- **HU-07 (`#17`, PR #27):** simulador de entrevistas ES/EN (`POST/GET /api/v1/interviews`, `0002_interview_session.sql`, `interview.ts`, `InterviewDrawer.tsx` en Tablero) con 5 preguntas (3 técnicas + 2 conductuales STAR) y evaluación determinista RNF-05.

## [1.1.0] - 2026-12-01

### Added

- **HU-01 (`#11`, PR #22):** fallback determinista RNF-05 completo (`apps/api/src/services/fallback.ts`) que extrae perfil editable y genera 3–8 hallazgos con citas literales verificadas y `[corchetes]` incluso sin `ANTHROPIC_API_KEY`.
- **HU-02 (`#12`, PR #23):** arrastrar y soltar en el Tablero Kanban (`@dnd-kit/core`, RF-25) con actualización optimista, rollback ante error y botones de teclado intactos.
- **HU-03 (`#13`, PR #21):** ping real con timeout en `GET /api/v1/health` (`probeServiceHealth`) y comparador visual línea a línea `VersionDiff` (`v1 → v2`) con etiqueta «orientativo» en `/evaluacion`.
- **HU-04 (`#14`, PR #24):** adaptadores públicos HTTP JSON (`RemotiveAdapter`, `ArbeitnowAdapter`, `MultiSourceAdapter`) en `services/crawler/` (28 pruebas offline) y corrida real en vivo documentada en `docs/O4-CRAWL-REPORT.md` (20 vacantes reales en 3.08 s).

## [1.0.1] - 2026-12-01

Endurecimiento posterior a la auditoría de aceptación (`docs/ACCEPTANCE-AUDIT.md`, recomendaciones R2 y R3), sin cambios de funcionalidad para el usuario.

### Added

- **CI R2 — evals en el job `bun`:** el workflow ejecuta `bun run evals` en cada push y PR a `main`, verificando en CI los umbrales O1 ≥ 90 %, O2 = 100 % y O3 ≥ +15 pts (`.github/workflows/ci.yml`).
- **CI R2 — build del frontend:** el job `bun` ejecuta `bun run --cwd apps/web build`, atrapando regresiones de TypeScript/Vite de `apps/web` en CI y no solo en el build de Docker.
- **CI R2 — umbral de cobertura RNF-10:** además de `bun test --coverage packages apps evals`, un paso dedicado corre `bun test --coverage packages/scoring` y falla si la cobertura de líneas de `packages/scoring` baja del 70 %.
- **Pruebas R3 de requisitos Must:** casos RF-01 de rechazo `413` (archivo > 5 MB) y `422` (> 4 páginas), reintento de IA de BR-04 (salida inválida: 2 llamadas, error `AI_INVALID_OUTPUT` y 0 filas persistidas) y caso E2E de BR-02 (aplicar un hallazgo sin guardar explícitamente deja 0 versiones nuevas).

### Changed

- El script raíz `typecheck` incluye `apps/web`, cerrando la exclusión señalada en R2 (RNF-11/RNF-13): el typecheck de CI cubre los paquetes compartidos, la API, el MCP y el frontend.

### Security

- **CI R2 — escaneo de secretos sin dependencias externas:** el job `secrets` mantiene la verificación de que ningún `.env` está versionado (RNF-06) y agrega un escaneo determinista por expresiones regulares de patrones conocidos de claves y llaves privadas sobre los archivos listados por `git ls-files`. No usa acciones externas ni tokens adicionales, por lo que no introduce flakiness en repositorios privados.

## [1.0.0] - 2026-12-01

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

[Unreleased]: https://github.com/urielreyna06/rumbo/compare/v1.2.10...HEAD
[1.2.10]: https://github.com/urielreyna06/rumbo/compare/v1.2.9...v1.2.10
[1.0.1]: https://github.com/OWNER/REPO/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/OWNER/REPO/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/OWNER/REPO/releases/tag/v0.1.0
