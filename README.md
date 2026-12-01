# Rumbo

Copiloto de postulación de empleo para personas en Panamá: sube tu CV en PDF, recibe un **puntaje ATS orientativo** con una revisión adversarial que cita líneas exactas de tu documento, aplica mejoras con recalculo del puntaje, busca vacantes panameñas ordenadas por compatibilidad y dales seguimiento en un tablero Kanban.

> Rumbo **no postula en nombre de la persona** (BR-06) y el puntaje siempre se muestra como «orientativo» (BR-03, L10): no representa a ningún ATS comercial.

## Contexto académico

Proyecto final de **Tópicos Especiales II (1GS-241, II semestre 2026)** — Universidad Tecnológica de Panamá (UTP), Prof. Regis Rivera. Entrega y presentación: **16 de diciembre de 2026**. La guía del curso pide construir el producto con un proceso **multiagente documentado y verificable** (ver «Proceso multiagente»).

| Documento | Contenido |
| --- | --- |
| [PRD del proyecto final](<Rumbo PRD del proyecto final.md>) | Requisitos, alcance, plan y decisiones |
| [specs/architecture.md](specs/architecture.md) | Arquitectura de alto nivel, diagrama y decisiones |
| [specs/](specs/) | `outcome`, `business-rules`, `api`, `acceptance-criteria`, `data-model`, `ai-log` |
| [CHANGELOG.md](CHANGELOG.md) | Historial de cambios por versión |

## Módulos

| Módulo | Qué hace | Requisitos |
| --- | --- | --- |
| **M1 · Perfil** | Subida de CV en PDF (≤ 5 MB, ≤ 4 págs.), extracción de texto y perfil estructurado editable | RF-01 a RF-05 |
| **M2 · Evaluación** | Puntaje ATS por reglas (0–100), revisión adversarial con citas validadas, plan de mejora, recalculo e historial de versiones | RF-06 a RF-14 |
| **M3 · Radar** | Crawler bajo demanda de una fuente de vacantes en Panamá, compatibilidad 0–100 y explicación del top 10 | RF-15 a RF-20 |
| **M4 · Tablero** | Kanban de 4 columnas: Por aplicar, Aplicada, Entrevista, Descartada | RF-21 a RF-25 |

Los puntajes (ATS y compatibilidad) son **deterministas**: los calcula un motor de reglas en código, nunca la IA (BR-05). La IA solo extrae, encuentra problemas con cita textual y explica resultados; el backend descarta todo hallazgo cuya cita no exista en el CV (RF-09, objetivo O2).

## Resultados verificados (O1–O6)

Medidos el 2026-12-01 sobre `main` tras integrar los PRs #1–#5. Detalle de sesiones en [specs/ai-log.md](specs/ai-log.md); guion de la defensa en [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md).

| Objetivo | Resultado verificado | Cómo se verificó |
| --- | --- | --- |
| O1 · Extracción del perfil | **100.0 %** de campos correctos (meta ≥ 90 %) | `bun run evals` sobre 10 CV sintéticos de Panamá |
| O2 · Citas verificables | **100.0 %** de citas válidas conservadas y **100.0 %** de citas inventadas rechazadas | `bun run evals` (filtro de citas textuales, BR-01) |
| O3 · Mejora del CV | **+34.0 pts** promedio tras aplicar el plan (meta ≥ +15 pts) | `bun run evals` (mismo motor de reglas, antes/después) |
| O4 · Vacantes en Panamá | Crawler FastAPI con JobSpy y Scrapling HTTP que respeta `robots.txt` con fallo cerrado, más fixtures de Panamá | `pytest`: **19 passed** en `services/crawler` |
| O5 · Seguimiento Kanban | Una tarjeta recorre las 4 columnas (Por aplicar → Aplicada → Entrevista → Descartada) y se verifica BR-06 (sin postulación automática) | Prueba Playwright E2E `e2e/rumbo-o5.spec.ts` con `bun run test:e2e`: 1 passed |
| O6 · Proceso multiagente | 7 roles de agente con trazabilidad en Git (`Agent:` + `Co-Authored-By:`), revisión cruzada en sesión independiente y registro en `specs/ai-log.md` | Historial de Git y [specs/ai-log.md](specs/ai-log.md) |

Arranque completo verificado con `docker compose up --build`: **87.1 s** en frío para los 5 servicios, dentro de la meta RNF-01 (< 180 s).

## Arquitectura

Cinco servicios en Docker Compose. La web solo habla con la API; la API orquesta los agentes y accede a datos y al crawler **únicamente a través del servidor MCP** (toda la IA generativa pasa por MCP).

```mermaid
flowchart LR
  U["Persona usuaria<br/>navegador web"]
  subgraph DC["Docker Compose · despliegue local"]
    FE["Frontend<br/>React · Tailwind · TypeScript"]
    BE["Backend API<br/>Bun · Hono · TypeScript<br/>motor de reglas + orquestador IA"]
    MCP["Servidor MCP<br/>TypeScript · MCP SDK"]
    DB[("Base de datos<br/>PostgreSQL")]
    CR["Crawler<br/>Python · FastAPI<br/>Scrapling + JobSpy"]
  end
  LLM["Modelo de lenguaje<br/>Claude · API de Anthropic"]
  P["Portales de empleo<br/>Panamá"]

  U -- HTTPS --> FE
  FE -- "REST (JSON)" --> BE
  BE -- "tool use" --> LLM
  BE -- MCP --> MCP
  BE -- SQL --> DB
  MCP -- SQL --> DB
  MCP -- búsqueda --> CR
  CR -- vacantes --> DB
  CR -- HTTP --> P
```

| Servicio | Stack | Responsabilidad |
| --- | --- | --- |
| `web` | React, Vite, Tailwind CSS, TypeScript (Nginx) | Interfaz: perfil, evaluación, radar, tablero |
| `api` | Bun, Hono, Drizzle, Zod, SDK de Anthropic | Endpoints REST (`/api/v1`), orquestación de agentes, motor de reglas |
| `mcp` | Bun, SDK oficial de MCP (TypeScript) | Herramientas de los agentes: `get_cv_text`, `get_profile`, `save_profile`, `get_ats_score`, `save_findings`, `search_jobs`, `get_job`, `save_job_skills`, `get_match` |
| `crawler` | Python 3.12, FastAPI, Scrapling (`Fetcher` HTTP + robots.txt) y JobSpy | Buscar y normalizar vacantes de Panamá (adaptador por fuente; una sola fuente en la entrega, L6) |
| `db` | PostgreSQL 17 | Persistencia (CV, versiones, evaluaciones, vacantes, postulaciones, costos de IA) |

**Agentes en tiempo de ejecución** (flujo de pasos fijos, no autónomo; Haiku 5.5 por defecto, presupuesto total ≤ USD 5): extractor de perfil, revisor adversarial, analista de vacantes y explicador de compatibilidad. Detalle en [specs/architecture.md](specs/architecture.md).

### Estructura del repositorio

```text
rumbo/
├─ apps/           # web (React + Vite), api (Bun + Hono), mcp (servidor MCP)
├─ services/       # crawler (Python)
├─ packages/       # shared (esquemas Zod) y scoring (reglas ATS y compatibilidad)
├─ evals/          # 10 CV de prueba y valores esperados
├─ specs/          # outcome, architecture, business-rules, api,
│                  # acceptance-criteria, data-model, ai-log
├─ .claude/skills/ # skills del proyecto
├─ .github/        # workflows de CI y plantillas de issue y PR
├─ AGENTS.md
├─ CLAUDE.md
├─ CHANGELOG.md
├─ docker-compose.yml
└─ README.md
```

## Inicio rápido

Requisitos: Docker con Compose v2, [Bun](https://bun.sh) y una clave de Anthropic en `.env` (copia `.env.example`; `.env` nunca se sube al repositorio, RNF-06).

```bash
# 1. Levantar todo (db, api, web, crawler, mcp) — meta: < 3 min desde cero (RNF-01)
docker compose up --build

# 2. Verificar que los servicios responden
curl http://localhost:3000/api/v1/health   # ajusta el puerto a tu docker-compose.yml

# 3. Detener
docker compose down
```

Sin la clave de IA, el puntaje ATS, la compatibilidad y el tablero siguen funcionando (RNF-05); solo fallan extracción y revisión adversarial.

### Desarrollo y pruebas

```bash
bun install        # workspaces de Bun (apps/*, packages/*)
bun test           # pruebas unitarias e integración (TypeScript)
bun test --coverage  # cobertura; meta ≥ 70 % en packages/scoring (RNF-10)
bun run typecheck  # TypeScript estricto (RNF-13)
bun run evals      # evals deterministas O1/O2/O3 (sin llamadas a IA)
bun run test:e2e   # Playwright E2E (O5): Kanban de 4 columnas + BR-06

# Crawler (Python)
cd services/crawler
uv run pytest      # normalización de vacantes
```

E2E con Playwright y evals de IA (`evals/`, 10 CV con valores esperados) según la estrategia de pruebas del PRD §5.1. En CI las pruebas con IA usan respuestas grabadas (fixtures).

## Proceso multiagente

Uriel dirige el proyecto: define el alcance, aprueba cada PR y hace el merge. **Ningún agente hace merge** y el Revisor nunca revisa código de su misma sesión.

| Agente | Herramienta | Salida |
| --- | --- | --- |
| Producto | Claude (chat y Docs) | PRD, `specs/outcome.md`, `specs/acceptance-criteria.md`, issues |
| UX/UI | Claude Design | Pantallas y guía visual |
| Arquitecto | Claude Code (modo plan) | `specs/architecture.md`, `specs/data-model.md`, `specs/api.md` |
| Desarrollador | Claude Code u OpenCode | Código, pruebas y PR (un issue por rama) |
| Revisor | Claude Code (sesión aparte) | Comentarios y veredicto sobre el diff del PR |
| QA | Claude Code | Pruebas, evals y E2E |
| DevOps y documentación | Claude Code | Dockerfiles, CI, README, CHANGELOG |

Convenciones (PRD §7.3): ramas `feat/<issue>-<slug>`, `fix/…`, `chore/…`, `docs/…` desde `main` protegida; Conventional Commits; autoría identificable con etiqueta `by:human` / `by:agent` en issues y PRs y trailers `Co-Authored-By:` + `Agent: <rol>` en commits de agente. Cada sesión de agente deja una entrada en [specs/ai-log.md](specs/ai-log.md) (AI Development Log). CI en verde y aprobación humana son requisito para integrar a `main` (RNF-11).

## Licencia y uso

Software con fines **académicos**, desarrollado para la asignatura 1GS-241 de la UTP. Sin licencia de código abierto asignada por ahora: todos los derechos reservados por el autor salvo uso docente y de evaluación dentro del curso. Las librerías de terceros conservan sus licencias (p. ej. Scrapling, BSD-3-Clause; JobSpy, MIT) y el crawler respeta `robots.txt` y los términos de cada portal.
