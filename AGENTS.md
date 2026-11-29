# AGENTS.md: contrato operativo de Rumbo

Instrucciones comunes para todo agente de desarrollo (Claude Code, OpenCode, Codex). Si algo aquí contradice el PRD, manda el PRD: `Rumbo PRD del proyecto final.md`.

## 1. Qué es Rumbo

Copiloto de postulación de empleo en Panamá: evalúa un CV en PDF con un puntaje ATS orientativo y una revisión adversarial con citas, propone mejoras y recalcula; busca vacantes, calcula compatibilidad y las sigue en un Kanban. Entrega: 16 dic 2026. Interfaz solo en español.

## 2. Antes de tocar código

1. Lee el issue y los specs que cita. Specs en `specs/`: `outcome.md`, `architecture.md`, `business-rules.md`, `data-model.md`, `api.md`, `acceptance-criteria.md`, `ai-log.md`.
2. Ubica el RF o RNF del issue en `specs/acceptance-criteria.md` y su suite de prueba.
3. Trabaja solo en tu rama y solo en los archivos del issue. Nada fuera del alcance (PRD §3).

## 3. Stack y estructura

| Servicio | Ruta | Stack |
| --- | --- | --- |
| web | `apps/web` | React, Vite, Tailwind v4, TanStack Query, TypeScript; Nginx. Diseño en `design/` |
| api | `apps/api` | Bun, Hono, Drizzle, Zod, SDK de Anthropic, cliente MCP |
| mcp | `apps/mcp` | Bun, SDK oficial de MCP en TypeScript, transporte HTTP |
| crawler | `services/crawler` | Python 3.12, uv, FastAPI, JobSpy + Scrapling (solo `Fetcher` HTTP, robots.txt activado) |
| db | — | PostgreSQL 17 |
| compartidos | `packages/shared`, `packages/scoring` | Esquemas Zod y tipos; reglas ATS y de compatibilidad |

Workspaces de Bun. Todo se levanta con `docker compose up`.

## 4. Reglas de arquitectura

- La web solo habla con la API (`/api/v1`, contrato en `specs/api.md`).
- La API sigue pasos fijos; no es un agente autónomo. Los cuatro agentes de ejecución (Extractor, Revisor adversarial, Analista de vacantes, Explicador) usan **solo** herramientas MCP; ningún agente toca la db o el crawler por otra vía.
- Prompts versionados en `apps/api/prompts/`. Modelo por defecto `claude-haiku-5-5`; cada llamada se registra en `ai_call`.
- Los puntajes salen de `packages/scoring` (funciones puras). La IA solo encuentra problemas con cita y explica.
- TypeScript estricto; los esquemas viven una sola vez en `packages/shared`.
- La clave de Anthropic solo en el servidor y en `.env` (nunca en Git). El contenido del CV nunca va a logs.

## 5. Reglas de negocio (no negociables)

Detalle y pruebas en `specs/business-rules.md`.

| ID | Regla |
| --- | --- |
| BR-01 | La IA nunca agrega experiencia, títulos ni habilidades que no estén en el CV; solo reformula texto existente |
| BR-02 | Ningún cambio al CV se guarda sin una acción explícita de la persona |
| BR-03 | El puntaje ATS siempre se muestra con la etiqueta «orientativo» |
| BR-04 | Toda salida de la IA se valida con Zod; si falla, un reintento y luego error sin guardar nada |
| BR-05 | El puntaje ATS y el de compatibilidad son deterministas; la IA solo explica |
| BR-06 | Rumbo no postula ni contacta empresas en nombre de la persona |
| BR-07 | Una vacante se identifica por su URL; si existe, se actualiza (upsert) |
| BR-08 | Crawler: máximo una corrida por minuto y 50 vacantes por corrida |

Reglas de interfaz UI-1 a UI-4 (sin «Postular», `[corchetes]` bloquean guardar) en el mismo archivo.

## 6. Git (PRD §7.3)

| Elemento | Convención |
| --- | --- |
| Ramas | `main` protegida. `feat/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<slug>`, `docs/<slug>` |
| Commits | Conventional Commits: `feat(api): ...`, `test(scoring): ...`, `docs(specs): ...` |
| Autoría de agente | Trailers obligatorios al final del mensaje (ver abajo) |
| Autoría humana | Sin trailers de agente |
| Issues | Uno por requisito o tarea; etiquetas `M1`–`M4`, prioridad y `by:human` o `by:agent` |
| PRs | Plantilla: requisitos cubiertos, pruebas, entrada del AI log y etiqueta de autoría. CI en verde y aprobación de Uriel |
| Versiones | `v0.1.0` por módulo; `v1.0.0` el 13 dic; `CHANGELOG.md` en cada tag |

Commit de agente:

```text
feat(scoring): calcula la categoría de logros cuantificados

Implementa RF-06 (categoría 4 de la tabla 4.5). Refs #12

Agent: Desarrollador
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

`Agent:` lleva uno de estos roles: Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA, DevOps y documentación. `Co-Authored-By:` nombra el modelo real de la sesión.

Límites:

- **Ningún agente hace merge** ni empuja a `main`. Uriel aprueba y hace merge.
- El Revisor nunca revisa código escrito en su misma sesión.
- Nada de `--no-verify`, `push --force` a ramas compartidas ni commits de `.env`.
- Cada sesión agrega su entrada a `specs/ai-log.md` (skill `rumbo-ai-log`).

## 7. Verificación

Corre lo que aplique a tu cambio y pega la salida real en el PR. Las afirmaciones sin salida no cuentan como evidencia.

```bash
bun install
bun run lint
bun run typecheck                                   # tsc --noEmit en todos los workspaces
bun test                                            # unitarias e integración TS
bun test --coverage packages/scoring                # RNF-10: ≥ 70 %
cd services/crawler && uv run pytest                # crawler
bunx playwright test                                # E2E
bun run evals                                       # evals con fixtures
docker compose up --build -d && curl -fsS localhost:8080/api/v1/health
```

Los nombres exactos de los scripts y el puerto los definen `package.json` y `docker-compose.yml`; si un script aún no existe, dilo en el PR en vez de inventar el resultado.

## 8. Skills del proyecto

En `.claude/skills/` (otros agentes: léelas como markdown):

- `rumbo-specs`: leer y actualizar `specs/` y la trazabilidad RF → issue → PR.
- `rumbo-scoring`: tablas 4.5 y 4.6 y cómo probarlas.
- `rumbo-git`: ramas, commits y trailers.
- `rumbo-ai-log`: entradas del AI Development Log.
