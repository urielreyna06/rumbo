<p align="center">
  <img src="assets/banner.svg" width="100%" alt="Rumbo — copiloto de postulación de empleo para Panamá" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/versión-v1.2.9-0D1117?style=flat-square&color=0B6A8C" alt="Versión v1.2.9">
  <img src="https://img.shields.io/badge/Bun-TypeScript-0D1117?style=flat-square&color=5BB8DC" alt="Bun y TypeScript">
  <img src="https://img.shields.io/badge/Docker_Compose-5_servicios-0D1117?style=flat-square&color=0B6A8C" alt="Docker Compose, 5 servicios">
  <img src="https://img.shields.io/badge/IA-vía_MCP-0D1117?style=flat-square&color=F2A54D" alt="IA vía MCP">
  <img src="https://img.shields.io/badge/UTP-1GS--241-0D1117?style=flat-square&color=067647" alt="UTP 1GS-241">
</p>

<p align="center">
  <em>Tu CV, un puntaje honesto y un rumbo claro hacia la próxima entrevista.</em>
</p>

---

**Rumbo** es un copiloto de postulación de empleo para personas en Panamá: sube
tu CV en PDF, recibe un **puntaje ATS orientativo** con una revisión adversarial
que cita líneas exactas de tu documento, aplica mejoras con recálculo del
puntaje, busca vacantes ordenadas por compatibilidad y dales seguimiento en un
tablero Kanban.

```text
CV en PDF → perfil editable → puntaje ATS + hallazgos citados → vacantes compatibles → tablero de seguimiento
```

> [!NOTE]
> Rumbo **no postula en nombre de la persona** (BR-06) y el puntaje siempre se
> muestra como «orientativo» (BR-03, L10): no representa a ningún ATS comercial.

## Contexto académico

Proyecto final de **Tópicos Especiales II (1GS-241, II semestre 2026)** —
Universidad Tecnológica de Panamá (UTP), Prof. Regis Rivera. Entrega y
presentación: **16 de diciembre de 2026**. La guía del curso pide construir el
producto con un proceso **multiagente documentado y verificable** (ver
[Proceso multiagente](#proceso-multiagente)).

| Documento | Contenido |
| --- | --- |
| [PRD del proyecto final](<Rumbo PRD del proyecto final.md>) | Requisitos, alcance, plan y decisiones |
| [specs/architecture.md](specs/architecture.md) | Arquitectura de alto nivel, diagrama y decisiones |
| [specs/](specs/) | `outcome`, `business-rules`, `api`, `acceptance-criteria`, `data-model`, `ai-log` |
| [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) · [docs/DEFENSE-DECK.md](docs/DEFENSE-DECK.md) | Guion de la demo y diapositivas de la defensa |
| [CHANGELOG.md](CHANGELOG.md) | Historial de cambios por versión |

## Módulos

| Módulo | Qué hace | Requisitos |
| --- | --- | --- |
| **M1 · Perfil** | Subida de CV en PDF (≤ 5 MB, ≤ 4 págs.), extracción de texto y perfil estructurado editable | RF-01 a RF-05 |
| **M2 · Evaluación** | Puntaje ATS por reglas (0–100), revisión adversarial con citas validadas, plan de mejora, recálculo e historial de versiones | RF-06 a RF-14 |
| **M3 · Radar** | Crawler bajo demanda con adaptadores públicos (`Remotive`/`Arbeitnow`/`multi`), compatibilidad 0–100, adaptar CV por vacante y búsquedas programadas opt-in | RF-15 a RF-20 |
| **M4 · Tablero** | Kanban de 4 columnas con arrastrar y soltar: Por aplicar, Aplicada, Entrevista, Descartada | RF-21 a RF-25 |

Los puntajes (ATS y compatibilidad) son **deterministas**: los calcula un motor
de reglas en código, nunca la IA (BR-05). La IA solo extrae, encuentra problemas
con cita textual y explica resultados; el backend descarta todo hallazgo cuya
cita no exista en el CV (RF-09, objetivo O2).

<details>
<summary>Capacidades entregadas en <code>v1.1.0</code>–<code>v1.2.5</code> (HU-01..HU-10, issues <code>#11</code>–<code>#20</code>)</summary>

- **HU-01** (`#11`): fallback determinista RNF-05 sin clave de IA (perfil editable + 3–8 hallazgos con citas literales).
- **HU-02** (`#12`): arrastrar y soltar en el Tablero con `@dnd-kit/core` (RF-25), con botones accesibles intactos.
- **HU-03** (`#13`): ping real en `GET /api/v1/health` y comparador visual `VersionDiff` (`v1 → v2`).
- **HU-04** (`#14`): adaptadores públicos en vivo `Remotive`/`Arbeitnow`/`multi` (20 vacantes reales en 3.08 s).
- **HU-05** (`#15`): **«Adaptar CV a esta vacante»** respetando BR-01/BR-02 y `[corchetes]`.
- **HU-06** (`#16`): **«Versión en inglés (EN)»** del CV en Perfil.
- **HU-07** (`#17`): **«Practicar entrevista»** — simulador ES/EN con evaluación STAR.
- **HU-08** (`#18`): recordatorios y borradores de seguimiento copiables sin auto-envío (BR-06), con aviso en Inicio.
- **HU-09** (`#19`): **«Imprimir / PDF»** y **«Portafolio HTML»** 100 % offline.
- **HU-10** (`#20`): búsquedas programadas opt-in cada 24 h en Radar.

</details>

## Resultados verificados

| Objetivo / suite | Resultado | Cómo se verificó |
| --- | --- | --- |
| Pruebas Bun | **90 pass, 0 fail** (529 `expect()`, 13 archivos) | `bun run test` · `v1.2.9`, 2026-12-13 |
| TypeScript estricto | **0 errores** en los 5 paquetes (RNF-13) | `bun run typecheck` · `v1.2.9`, 2026-12-13 |
| Crawler Python | **31 passed** (Remotive, Arbeitnow, `multi`, ranking de relevancia y fallback Panamá) | CI `Python · crawler pytest` · `v1.2.9`, 2026-12-13 |
| O1 · Extracción del perfil | **100.0 %** de campos correctos (meta ≥ 90 %) | `bun run evals` sobre 10 CV sintéticos de Panamá · 2026-12-13 |
| O2 · Citas verificables | **100 % / 100 %**: citas válidas conservadas / citas inventadas rechazadas | `bun run evals` (filtro de citas textuales, BR-01) · 2026-12-13 |
| O3 · Mejora del CV | **+34.0 pts** promedio tras aplicar el plan (meta ≥ +15 pts) | `bun run evals` (mismo motor de reglas, antes/después) · 2026-12-13 |
| O4 · Vacantes reales | **20 vacantes reales en 3.08 s** (`Remotive` 16 + `Arbeitnow` 4, `multi`, `fallback_used=false`) | Corrida en vivo en [docs/O4-CRAWL-REPORT.md](docs/O4-CRAWL-REPORT.md) · `v1.2.5` |
| O5 · Seguimiento Kanban | **7 passed** en Chrome real (BR-02, BR-03, BR-06, O5, HU-01..HU-10 y QA) | `bun run test:e2e` (Playwright) · `v1.2.8` |
| O6 · Proceso multiagente | 7 roles de agente con trazabilidad en Git (`Agent:` + `Co-Authored-By:`), revisión cruzada en sesión independiente y registro en `specs/ai-log.md` | Historial de Git y [specs/ai-log.md](specs/ai-log.md) |

Arranque completo con `docker compose up --build`: **87.1 s** en frío para los
5 servicios (medido en `v1.2.5`), dentro de la meta RNF-01 (< 180 s).

## Inicio rápido

Requiere **Docker con Compose v2** y [Bun](https://bun.sh).

```bash
# 1. Configuración local (.env nunca se sube al repositorio, RNF-06)
cp .env.example .env          # la clave de IA es opcional

# 2. Levantar todo (db, api, web, crawler, mcp) — meta: < 3 min desde cero (RNF-01)
docker compose up --build -d

# 3. Abrir la app y verificar la salud real (HU-03)
#    App:   http://localhost:8080
curl http://localhost:8080/api/v1/health

# 4. Detener
docker compose down
```

**Demo en 7 minutos:** sube `evals/demo-cv-daniela-rios.pdf` (o pulsa «Probar
con CV de ejemplo») y sigue [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md)
(defensa 2026-12-16).

## Proveedores de IA

La IA es **opcional**: sin clave, el fallback determinista RNF-05 (HU-01)
mantiene la extracción y la revisión al 100 %. Con una clave en `.env`, Rumbo
la detecta sola; el adaptador está en [`apps/api/src/services/llm.ts`](apps/api/src/services/llm.ts).

| Proveedor | Variable en `.env` | Modelo por defecto |
| --- | --- | --- |
| Anthropic | `ANTHROPIC_API_KEY` | `claude-haiku-5-5` |
| DeepSeek | `DEEPSEEK_API_KEY` | `deepseek-chat` |
| Google Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` |
| Groq | `GROQ_API_KEY` | `llama-3.3-70b-versatile` |
| OpenRouter | `OPENROUTER_API_KEY` | `deepseek/deepseek-chat` |
| OpenAI | `OPENAI_API_KEY` | `gpt-4o-mini` |
| Ollama local (costo $0) | `AI_PROVIDER=ollama` | `qwen3:4b` |

Para forzar un proveedor o cambiar el modelo usa `AI_PROVIDER`, `AI_API_KEY`,
`AI_BASE_URL` y `AI_MODEL`. El gasto mensual tiene tope en `MAX_AI_BUDGET_USD`
(USD 5 por defecto) y se ve en `GET /api/v1/health` (`ai_cost_usd`).

## Arquitectura

Cinco servicios en Docker Compose. La web solo habla con la API; la API
orquesta los agentes y accede a datos y al crawler **únicamente a través del
servidor MCP** (toda la IA generativa pasa por MCP).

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
  LLM["Modelo de lenguaje<br/>Anthropic · DeepSeek · OpenAI-compatible · Ollama"]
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
| `web` | React, Vite, Tailwind CSS, TypeScript (Nginx) | Interfaz: perfil, evaluación, radar, tablero; expone el puerto `8080` y hace de proxy a `/api` |
| `api` | Bun, Hono, Drizzle, Zod, adaptador LLM multiproveedor | Endpoints REST (`/api/v1`), orquestación de agentes, motor de reglas |
| `mcp` | Bun, SDK oficial de MCP (TypeScript) | Herramientas de los agentes: `get_cv_text`, `get_profile`, `save_profile`, `get_ats_score`, `save_findings`, `search_jobs`, `get_job`, `save_job_skills`, `get_match` |
| `crawler` | Python 3.12, FastAPI, Scrapling (`Fetcher` HTTP + robots.txt) y JobSpy | Buscar y normalizar vacantes (adaptadores `Remotive`/`Arbeitnow`/`multi`, fixtures Panamá de fallback) |
| `db` | PostgreSQL 17 | Persistencia (CV, versiones, evaluaciones, vacantes, postulaciones, costos de IA) |

**Agentes en tiempo de ejecución** (flujo de pasos fijos, no autónomo; modelo
según el proveedor configurado, presupuesto total ≤ USD 5): extractor de
perfil, revisor adversarial, analista de vacantes y explicador de
compatibilidad. Detalle en [specs/architecture.md](specs/architecture.md).

<details>
<summary>Estructura del repositorio</summary>

```text
rumbo/
├─ apps/           # web (React + Vite), api (Bun + Hono), mcp (servidor MCP)
├─ services/       # crawler (Python)
├─ packages/       # shared (esquemas Zod) y scoring (reglas ATS y compatibilidad)
├─ evals/          # 10 CV de prueba y valores esperados
├─ e2e/            # pruebas Playwright en navegador real
├─ specs/          # outcome, architecture, business-rules, api,
│                  # acceptance-criteria, data-model, ai-log
├─ docs/           # guion de demo, deck de defensa, auditoría y reporte O4
├─ design/         # tokens y lienzos de diseño
├─ assets/         # banner del README
├─ .claude/skills/ # skills del proyecto
├─ .github/        # workflows de CI y plantillas de issue y PR
├─ AGENTS.md
├─ CLAUDE.md
├─ CHANGELOG.md
├─ docker-compose.yml
└─ README.md
```

</details>

## Desarrollo

```bash
bun install          # workspaces de Bun (apps/*, packages/*)
bun run test         # 90 pass, 0 fail (529 expect(), 13 archivos)
bun test --coverage  # cobertura; meta ≥ 70 % en packages/scoring (RNF-10)
bun run typecheck    # TypeScript estricto (RNF-13)
bun run evals        # O1 100.0 %, O2 100 % / 100 %, O3 +34.0 pts (sin llamadas a IA)
bun run test:e2e     # 7 passed en Chrome real

# Crawler (Python)
cd services/crawler
uv run pytest        # 31 passed
```

E2E con Playwright y evals de IA (`evals/`, 10 CV con valores esperados) según
la estrategia de pruebas del PRD §5.1. En CI las pruebas con IA usan respuestas
grabadas (fixtures).

## Proceso multiagente

Uriel dirige el proyecto: define el alcance, aprueba cada PR y hace el merge.
**Ningún agente hace merge** y el Revisor nunca revisa código de su misma sesión.

| Agente | Herramienta | Salida |
| --- | --- | --- |
| Producto | Claude (chat y Docs) | PRD, `specs/outcome.md`, `specs/acceptance-criteria.md`, issues |
| UX/UI | Claude Design | Pantallas y guía visual |
| Arquitecto | Claude Code (modo plan) | `specs/architecture.md`, `specs/data-model.md`, `specs/api.md` |
| Desarrollador | Claude Code u OpenCode | Código, pruebas y PR (un issue por rama) |
| Revisor | Claude Code (sesión aparte) | Comentarios y veredicto sobre el diff del PR |
| QA | Claude Code | Pruebas, evals y E2E |
| DevOps y documentación | Claude Code | Dockerfiles, CI, README, CHANGELOG |

Convenciones (PRD §7.3): ramas `feat/<issue>-<slug>`, `fix/…`, `chore/…`,
`docs/…` desde `main` protegida; Conventional Commits; autoría identificable con
etiqueta `by:human` / `by:agent` en issues y PRs y trailers `Co-Authored-By:` +
`Agent: <rol>` en commits de agente. Cada sesión de agente deja una entrada en
[specs/ai-log.md](specs/ai-log.md) (AI Development Log). CI en verde y
aprobación humana son requisito para integrar a `main` (RNF-11).

## Seguridad

> [!WARNING]
> No subas claves de IA ni CV reales al repositorio. `.env` está en
> `.gitignore` (RNF-06) y el CI tiene un job que falla si se versiona `.env` o
> si detecta patrones de secretos. Borrar un secreto del árbol actual no lo
> elimina de commits anteriores: si se filtra una clave, revócala en el
> proveedor.

## Licencia y uso

Software con fines **académicos**, desarrollado para la asignatura 1GS-241 de
la UTP. Sin licencia de código abierto asignada por ahora: todos los derechos
reservados por el autor salvo uso docente y de evaluación dentro del curso. Las
librerías de terceros conservan sus licencias (p. ej. Scrapling, BSD-3-Clause;
JobSpy, MIT) y el crawler respeta `robots.txt` y los términos de cada portal.

---

*Puntajes por reglas, citas verificables y la persona siempre al mando de su postulación.*
