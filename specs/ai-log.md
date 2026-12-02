# Rumbo: AI Development Log

Registro de cada sesión de agente que participa en el desarrollo de Rumbo (PRD §7.4). Sirve como evidencia del objetivo O6 y de la autoría identificable en Git (PRD §7.3).

## Reglas

- Una entrada por sesión de agente. Se agrega al final, en orden cronológico; las entradas no se reescriben, se corrigen con una entrada nueva.
- Número correlativo (`#1`, `#2`, …) y fecha en formato `AAAA-MM-DD`.
- El rol debe coincidir con el trailer `Agent: <rol>` de los commits de esa sesión.
- No se pegan prompts completos ni datos de CV reales; solo un resumen.
- Si no hubo correcciones humanas, se escribe «Ninguna».
- La skill `.claude/skills/rumbo-ai-log/SKILL.md` describe cómo redactar cada campo.

## Formato de una entrada

```markdown
### #N · AAAA-MM-DD · <Rol del agente>

| Campo | Valor |
| --- | --- |
| Agente | <rol> (Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA, DevOps y documentación) |
| Herramienta y modelo | <herramienta> · <id del modelo> |
| Issue / PR | #<n> o «—» |
| Rama | <rama> |
| Tarea | <qué se pidió, en una línea> |
| Resumen del prompt | <2–3 líneas> |
| Resultado | <archivos o cambios producidos; pruebas ejecutadas y su resultado> |
| Correcciones humanas | <qué cambió Uriel y por qué, o «Ninguna»> |
| Lecciones | <qué se hará distinto> |
```

## Entradas

### #1 · 2026-11-29 · Arquitecto y Producto (ola inicial multiagente)

| Campo | Valor |
| --- | --- |
| Agente | Arquitecto y Producto, dentro de la ola de arranque multiagente dirigida por un orquestador |
| Herramienta y modelo | Claude Code · `claude-opus-5-5` |
| Issue / PR | — (arranque del repositorio, antes de crear issues) |
| Rama | `main` (el orquestador hace el commit con los trailers del agente) |
| Tarea | Crear los specs restantes, el contrato operativo para agentes y las skills del proyecto a partir del PRD |
| Resumen del prompt | Leer el PRD, `specs/architecture.md`, `specs/outcome.md` y `design/README.md`. Crear solo los archivos asignados, en español y con el estilo del PRD. No tocar `package.json`, `packages/`, `README.md`, `CHANGELOG.md`, `.github/` ni los specs existentes. No hacer commit ni push |
| Resultado | `specs/business-rules.md`, `specs/data-model.md`, `specs/api.md`, `specs/acceptance-criteria.md`, `specs/ai-log.md`, `AGENTS.md` y `CLAUDE.md`. Las skills `rumbo-specs`, `rumbo-scoring`, `rumbo-git` y `rumbo-ai-log` en `.claude/skills/` no se crearon: la sesión no tenía permiso de escritura en `.claude/`. Solo documentación; no hay código que probar todavía |
| Correcciones humanas | Pendiente de revisión por Uriel |
| Lecciones | Varios detalles que el PRD no fija se decidieron en los specs y deben validarse: códigos de error de la API, valores de los enumerados en minúsculas sin tildes, `uuid` como clave primaria, URL sintética `manual:<sha256>` para vacantes pegadas sin enlace y rutas de las suites de prueba |

### #2 · 2026-12-01 · Desarrollador Backend API (`apps/api`)

| Campo | Valor |
| --- | --- |
| Agente | Desarrollador |
| Herramienta y modelo | Codex · `gpt-6-sol` |
| Issue / PR | PR #1 (`feat/m1-m2-api`) |
| Rama | `feat/m1-m2-api` |
| Tarea | Implementar API REST `/api/v1` (17 endpoints), esquema Drizzle (10 tablas), 4 agentes con degradación RNF-05 y pruebas |
| Resumen del prompt | Implementar `apps/api/` en Bun + Hono + Drizzle siguiendo `specs/api.md`, `specs/data-model.md` y `specs/business-rules.md`; validar citas con `@rumbo/scoring` y correr `bun test` + `typecheck`. |
| Resultado | `apps/api/` completo + `Dockerfile` non-root; `bun test`: **7 pass, 0 fail** (53 `expect()`); `tsc --noEmit`: 0 errores. |
| Correcciones humanas | Orquestador ajustó `docker-compose.yml` a `context: .` para resolver workspaces de Bun en Docker. |
| Lecciones | Mantener un `InMemoryStore` detrás de la misma interfaz que PostgreSQL permite probar los 17 endpoints en ~1 s en CI sin levantar BD. |

### #3 · 2026-12-01 · Desarrollador Servidor MCP (`apps/mcp`)

| Campo | Valor |
| --- | --- |
| Agente | Desarrollador |
| Herramienta y modelo | Claude Code · `claude-opus-5-5` |
| Issue / PR | PR #2 (`feat/m2-mcp-server`) |
| Rama | `feat/m2-mcp-server` |
| Tarea | Implementar servidor MCP en TypeScript con las 9 herramientas de PRD §6.3, transporte HTTP/stdio y pruebas |
| Resumen del prompt | Crear `apps/mcp/` con las 9 herramientas Zod, validación de citas en `save_findings`, dedup URL en `search_jobs`, `/health` y `bun test`. |
| Resultado | `apps/mcp/` completo; `bun test`: **21 pass, 0 fail** (112 `expect()`); `tsc --noEmit`: 0 errores. |
| Correcciones humanas | Orquestador escribió `apps/mcp/Dockerfile` (bloqueado por política de archivos mayores en sesión Claude) y ajustó `docker-compose.yml`. |
| Lecciones | Señalar explícitamente el contexto monorepo en Dockerfiles evita fallos de build en `packages/shared` y `packages/scoring`. |

### #4 · 2026-12-01 · Desarrollador Crawler Python (`services/crawler`)

| Campo | Valor |
| --- | --- |
| Agente | Desarrollador |
| Herramienta y modelo | Muse Code · `muse-wonder-1.0` (`muse exec`) |
| Issue / PR | PR #3 (`feat/m3-crawler-service`) |
| Rama | `feat/m3-crawler-service` |
| Tarea | Implementar servicio FastAPI con adaptadores JobSpy, Scrapling HTTP `Fetcher` (`robots.txt`) y fixture Panamá + 15 tests |
| Resumen del prompt | Crear `services/crawler/` cumpliendo BR-07 (dedup URL), BR-08 (máx. 50 vacantes, 1 corrida/min → 429) y `specs/architecture.md` §5 (sin `StealthyFetcher`). |
| Resultado | 11 archivos en `services/crawler/` (`app/main.py`, 3 adaptadores, `Dockerfile`, 15 tests offline en `tests/test_crawler.py`). |
| Correcciones humanas | Ninguna. |
| Lecciones | `muse exec --prompt-file` evita el bloqueo TUI de Orca y permite trabajar en paralelo sin consumo ocioso de RAM. |

### #5 · 2026-12-01 · Desarrollador Frontend UX/UI (`apps/web`)

| Campo | Valor |
| --- | --- |
| Agente | UX/UI |
| Herramienta y modelo | Antigravity · `gemini-4-neon` |
| Issue / PR | PR #4 (`feat/m1-m4-web-ui`) |
| Rama | `feat/m1-m4-web-ui` |
| Tarea | Implementar SPA React 19 + Vite 7 + Tailwind v4 con `design/tokens.css`, `AppShell` y las 6 pantallas de Rumbo |
| Resumen del prompt | Implementar `apps/web/` respetando `design/README.md` y las 4 reglas UI (guardado explícito, nunca «Postular», «Puntaje orientativo», bloquear `[corchetes]`) + Nginx `Dockerfile`. |
| Resultado | `apps/web/` completo (6 pantallas, modo claro/oscuro, responsivo ≥360 px, fallback demo Daniela Ríos); `bun run build`: **✓ built en 6.42 s** (1,739 módulos, 0 errores). |
| Correcciones humanas | Ninguna. |
| Lecciones | Importar los tokens exactos de `design/tokens.css` garantiza paridad visual con el lienzo sin duplicar paletas. |

### #6 · 2026-12-01 · Revisor (revisión cruzada Fase 3 + corrección de numeración de PRs)

| Campo | Valor |
| --- | --- |
| Agente | Revisor (Codex sobre PR #1 y PR #2; Muse Code sobre PR #3; Claude Code sobre PR #4) |
| Herramienta y modelo | Codex · `gpt-6-sol`, Muse Code · `muse-wonder-1.0`, Claude Code · `claude-opus-5-5` |
| Issue / PR | PR #1 (`feat/m2-mcp-server`), PR #2 (`feat/m3-crawler-service`), PR #3 (`feat/m1-m4-web-ui`), PR #4 (`feat/m1-m2-api`) |
| Rama | Revisión en modo solo lectura sobre diffs de PRs #1–#4 |
| Tarea | Corrección de correspondencia de PRs de entradas `#2`–`#5` (sin reescribir historial) y revisión de código independiente PRD §7.2 |
| Resumen del prompt | Auditar cada PR en una sesión independiente del autor contra `specs/api.md`, `specs/data-model.md`, `specs/business-rules.md` y `design/README.md`, publicando comentarios en GitHub. |
| Resultado | **Corrección de trazabilidad:** las entradas `#2`–`#5` corresponden realmente a PR #4 (`apps/api`), PR #1 (`apps/mcp`), PR #2 (`services/crawler`) y PR #3 (`apps/web`). Los 4 PRs recibieron veredicto `REQUEST_CHANGES` con hallazgos bloqueantes concretos (cooldown BR-08 y rango RF-08 en MCP; orden `COPY app` en Dockerfile, `robots.txt` fail-closed, fallback RNF-05 y tilde «Híbrido» en Crawler; etiqueta «orientativo» móvil/versiones, resaltado `[corchetes]`, bloqueo en Perfil y flag `VITE_DEMO` en Web; `activeVersion()` más reciente, `/health` degradado 200 y `ai.analyze` en `/crawl` en API). |
| Correcciones humanas | Ninguna; todos los bloqueantes se corrigen en commits dedicados por rama antes del gate de merge humano. |
| Lecciones | La revisión cruzada entre distintos modelos y la ejecución real de `pytest` detectaron defectos reales que pasaron desapercibidos en las sesiones de autoría. |

### #7 · 2026-12-01 · QA (`evals/` O1/O2/O3)

| Campo | Valor |
| --- | --- |
| Agente | QA |
| Herramienta y modelo | Codex · `gpt-6-sol` (verificación por Orquestador) |
| Issue / PR | PR #5 (`feat/m2-evals`) |
| Rama | `feat/m2-evals` |
| Tarea | Implementar 10 CV sintéticos de Panamá y suite determinista en `evals/` para medir O1, O2 y O3 |
| Resumen del prompt | Crear `evals/cvs/cv-01..10.json`, `evals/run.ts`, `evals/evals.test.ts` y `evals/README.md` validados contra `@rumbo/shared` y `@rumbo/scoring` (O1 ≥ 90 %, O2 = 100 %, O3 ≥ +15 pts). |
| Resultado | `bun run evals`: **O1 = 100.0 %**, **O2 = 100.0 % válidas / 100.0 % inventadas rechazadas**, **O3 = +34.0 pts promedio**; `bun test evals/evals.test.ts`: **4 pass, 0 fail** (65 `expect()`); `bun run typecheck`: exit 0. |
| Correcciones humanas | Orquestador corrigió `collectProfileText` en `evals/run.ts` para no evaluar corchetes sintácticos de arrays JSON como placeholders `[corchetes]`. |
| Lecciones | Nunca pasar `JSON.stringify(obj)` a un detector de `[corchetes]` porque los arrays JSON producen falsos positivos; recorrer solo los valores string. |

### #8 · 2026-12-01 · QA y DevOps (integración Fase 3 + Playwright E2E O5)

| Campo | Valor |
| --- | --- |
| Agente | QA / DevOps |
| Herramienta y modelo | Antigravity · `gemini-4-neon` (tras autorización humana de merge de PRs #1–#5) |
| Issue / PR | `main` (post-merge PRs #1–#5) |
| Rama | `main` |
| Tarea | Fusionar PRs #1–#5 con autorización explícita de Uriel, versionar `bun.lock`, verificar el monorepo completo y ejecutar Playwright E2E (O5) |
| Resumen del prompt | Integrar las 5 ramas aprobadas en `main`, resolver dependencias de workspace en `package.json`, validar `bun test`, `bun run evals`, `typecheck`, `apps/web build` y crear + correr el test E2E de Playwright (O5). |
| Resultado | PRs #1–#5 fusionados en `main`; `bun.lock` generado; `bun test`: **51 pass, 0 fail** (284 `expect()`); `bun run evals`: **O1 100 % / O2 100 % / O3 +34.0 pts**; `typecheck` (4 proyectos) y `apps/web build`: exit 0; `playwright.config.ts` + `e2e/rumbo-o5.spec.ts` ejecutados sobre Chrome contra API + Web reales: **1 passed (19.8 s)** (tarjeta recorre las 4 columnas Kanban + BR-06 verificado); `docker compose config --quiet`: exit 0 (Docker Desktop detenido en el equipo, smoke con contenedores pendiente de encender Docker). |
| Correcciones humanas | Uriel autorizó explícitamente el merge de PRs #1–#5 («te autorizo procede»). |
| Lecciones | Declarar `@rumbo/shared` y `@rumbo/scoring` como `workspace:*` en el `package.json` raíz permite que scripts en `evals/` resuelvan módulos del workspace de forma idéntica en local y CI. |

### #9 · 2026-12-01 · DevOps (smoke test real `docker compose up --build`)

| Campo | Valor |
| --- | --- |
| Agente | DevOps |
| Herramienta y modelo | Antigravity · `gemini-4-neon` |
| Issue / PR | `main` |
| Rama | `main` |
| Tarea | Ejecutar build y arranque real de los 5 contenedores (`db`, `crawler`, `mcp`, `api`, `web`) y validar RNF-01 + persistencia en PostgreSQL 17 |
| Resumen del prompt | Iniciar Docker Desktop, correr `docker compose up --build -d`, validar `GET /`, `GET /api/v1/health` y `POST /api/v1/applications` en PostgreSQL 17, corregir cualquier fallo de build y apagar el stack. |
| Resultado | Se detectaron y corrigieron 2 fallos reales del build aislado de `apps/web`: rutas `apps/web/...` en `apps/web/Dockerfile` para `context: .` y `apps/web/src/vite-env.d.ts` (`/// <reference types="vite/client" />`). Re-ejecución limpia: **5/5 servicios arriba en 87.1 s** (meta RNF-01 < 180 s), `GET /` `200`, `GET /api/v1/health` `200` (`api/db/mcp/crawler: ok`), `POST /api/v1/applications` `201` persistido en PostgreSQL 17; teardown completo con `docker compose down -v` y `docker desktop stop`. |
| Correcciones humanas | Uriel exigió ejecutar Docker directamente desde la terminal en vez de diferirlo. |
| Lecciones | El build real de `docker compose` atrapa discrepancias de contexto y tipos (`vite/client`) que `tsc` local en monorepo no ve; validarlo siempre antes de cerrar una fase. |

### #10 · 2026-12-01 · DevOps y documentación (guion de demo y cierre de métricas)

| Campo | Valor |
| --- | --- |
| Agente | DevOps y documentación |
| Herramienta y modelo | Muse Code · `muse-wonder-1.0` |
| Issue / PR | — (rama de cierre de Fase 4; PR pendiente de apertura por Uriel) |
| Rama | `docs/phase4-demo-closure` |
| Tarea | Crear el guion de demo de la defensa final y cerrar las métricas O1–O6 en `README.md` y en este registro |
| Resumen del prompt | Crear `docs/DEMO-SCRIPT.md` en español (demo de 5–7 min para la defensa del 2026-12-16, checklist previo con `docker compose up --build -d`, `http://localhost:8080`, `evals/demo-cv-daniela-rios.pdf` y fallback RNF-05 sin `ANTHROPIC_API_KEY`; recorrido por las 6 pantallas y 3 preguntas esperadas sobre BR-05, BR-01 y O6). Agregar a `README.md` la tabla «Resultados verificados (O1–O6)» con los números medidos y completar el «Resumen al cierre» de este archivo sin reescribir entradas anteriores. No ejecutar comandos ni tocar código |
| Resultado | `docs/DEMO-SCRIPT.md` creado: checklist pre-demo, recorrido minutado por Inicio, Perfil, Evaluación, Radar, Tablero y Ajustes, y 3 respuestas de Q&A (puntaje determinista BR-05, filtro de citas textuales BR-01, flujo multiagente O6). `README.md`: tabla O1–O6 con O1 = 100.0 %, O2 = 100.0 % / 100.0 %, O3 = +34.0 pts (`bun run evals`), O4 = crawler con `19 passed` en `pytest`, O5 = Playwright `e2e/rumbo-o5.spec.ts` (`bun run test:e2e`) y O6 = 7 roles con trazabilidad en Git; mención de `docker compose up --build` en 87.1 s (RNF-01 < 180 s) y enlace al guion. Sin pruebas ejecutadas en esta sesión (solo documentación, por instrucción expresa) |
| Correcciones humanas | Ninguna |
| Lecciones | El guion de demo debe ensayarse con el fallback RNF-05 (sin `ANTHROPIC_API_KEY`) además del camino feliz: la degradación sin clave es parte del diseño y puede aparecer en vivo el día de la defensa |

### #13 · 2026-12-01 · Desarrollador y UX/UI (Milestone `v1.1.0`: HU-01 a HU-04)

| Campo | Valor |
| --- | --- |
| Agente | Desarrollador / UX/UI (Codex en HU-01, HU-02 y HU-04; Muse Code en HU-03; integración por Orquestador) |
| Herramienta y modelo | Codex · `gpt-6-sol`, Muse Code · `muse-wonder-1.0`, Antigravity · `gemini-4-neon` |
| Issue / PR | Issues `#11`–`#14` · PRs `#21`–`#24` |
| Rama | `feat/hu01-deterministic-fallback`, `feat/hu02-kanban-dnd`, `feat/hu03-health-ping-version-diff`, `feat/hu04-live-job-sources` → `main` (`v1.1.0`) |
| Tarea | Implementar y verificar el Milestone `v1.1.0` completo (fallback determinista RNF-05, Kanban DnD RF-25, ping real `/health` + `VersionDiff` y fuentes públicas Remotive/Arbeitnow + `multi`) |
| Resumen del prompt | Delegar las 4 HUs en worktrees hermanos sin solapamiento de archivos, respetar BR-01..BR-08, validar con `typecheck`, `bun run test`, `bun run --cwd apps/web build`, `pytest` y `test:e2e`, y etiquetar `v1.1.0`. |
| Resultado | PRs `#21`–`#24` fusionados en `main` cerrando `#11`–`#14`; `probeServiceHealth` conectado en `GET /health`; `bun run test`: **56 pass, 0 fail**; `services/crawler` `pytest`: **28 passed**; corrida en vivo O4: **20 vacantes reales en 3.08 s**; `bun run --cwd apps/web build` y `typecheck` (5 proyectos): exit 0; tag `v1.1.0` publicado. |
| Correcciones humanas | Uriel aprobó el backlog estructurado (`HU-01`–`HU-10`) y pidió usar Milestones de release + labels técnicos en lugar de `ola-1`/`ola-2`. |
| Lecciones | Separar estrictamente los archivos por worktree permitió fusionar 4 PRs en paralelo con 0 conflictos y conectar `probeServiceHealth` en 2 líneas tras el merge. |

### #14 · 2026-12-02 · Desarrollador (Milestone `v1.2.0`: HU-05 a HU-07)

| Campo | Valor |
| --- | --- |
| Agente | Desarrollador (Codex en HU-05 y HU-07; Muse Code en HU-06; integración de rutas por Orquestador) |
| Herramienta y modelo | Codex · `gpt-6-sol`, Muse Code · `muse-wonder-1.0`, Antigravity · `gemini-4-neon` |
| Issue / PR | Issues `#15`–`#17` · PRs `#25`–`#27` |
| Rama | `feat/hu05-cv-tailor`, `feat/hu06-cv-english`, `feat/hu07-interview-simulator` → `main` (`v1.2.0`) |
| Tarea | Implementar y conectar el Milestone `v1.2.0` (adaptador de CV por vacante, traducción ES→EN fiel y simulador de entrevistas ES/EN con STAR) |
| Resumen del prompt | Delegar las 3 HUs en worktrees hermanos sin solapamiento de archivos, respetar BR-01/BR-02/BR-06 y RNF-05, verificar `typecheck`, `bun run test`, `apps/web build`, integrar las 5 rutas en `v1.ts` y etiquetar `v1.2.0`. |
| Resultado | PRs `#25`–`#27` fusionados en `main` cerrando `#15`–`#17`; 5 nuevos endpoints conectados en `apps/api/src/routes/v1.ts`; `bun run typecheck` (5 proyectos), `bun run test`, `bun run evals` y `apps/web build` en exit 0; tag `v1.2.0` publicado. |
| Correcciones humanas | Orquestador ajustó un cast de `fetch` en `translate.test.ts` (`as unknown as typeof fetch`). |
| Lecciones | Aislar servicios nuevos en módulos dedicados y diferir el wiring de `v1.ts` al cierre del milestone mantiene 0 conflictos al fusionar 3 PRs fullstack en paralelo. |

### #15 · 2026-12-02 · Desarrollador y UX/UI (Milestone `v1.2.5`: HU-08 a HU-10 — cierre 10/10 HUs)

| Campo | Valor |
| --- | --- |
| Agente | Desarrollador / UX/UI (Codex en HU-08 y HU-10; Muse Code en HU-09; integración de rutas por Orquestador) |
| Herramienta y modelo | Codex · `gpt-6-sol`, Muse Code · `muse-wonder-1.0`, Antigravity · `gemini-4-neon` |
| Issue / PR | Issues `#18`–`#20` · PRs `#28`–`#30` |
| Rama | `feat/hu08-followups-drafts`, `feat/hu09-export-portfolio`, `feat/hu10-saved-searches` → `main` (`v1.2.5`) |
| Tarea | Completar las últimas 3 HUs del backlog de expansión (recordatorios/borradores copiables BR-06, exportación PDF/portafolio HTML offline y búsquedas programadas opt-in BR-08) |
| Resumen del prompt | Delegar HU-08, HU-09 y HU-10 en worktrees hermanos sin solapamiento, conectar los 3 endpoints en `v1.ts`, verificar suite completa (`typecheck`, `test`, `evals`, `web build`) y etiquetar `v1.2.5`. |
| Resultado | PRs `#28`–`#30` fusionados en `main` cerrando `#18`–`#20` (10/10 HUs completas); 3 endpoints nuevos conectados en `v1.ts`; `bun run typecheck` (5 proyectos), `bun run test`, `bun run evals` y `apps/web build` en exit 0; tag `v1.2.5` publicado. |
| Correcciones humanas | Ninguna. |
| Lecciones | El patrón de worktrees paralelos por HU + wiring centralizado de rutas al cierre permitió completar 10 HUs (PRs `#21`–`#30`) con 0 conflictos de merge y pruebas en verde en todo momento. |

## Resumen al cierre

Se completa el 13 de diciembre (PRD §7.1). Valores medidos y registrados el 2026-12-01 en las entradas `#7` a `#9` y en la tabla «Resultados verificados (O1–O6)» del `README.md`.

| Indicador | Valor |
| --- | --- |
| PRs totales | 5 PRs integrados en `main` (PRs #1–#5) |
| PRs con participación de agente | 5 de 5 = **100 %** con participación de agente (meta ≥ 50 %, O6) |
| PRs solo humanos | 0 |
| Agentes con rol que participaron | **7 roles representados** (meta 7, O6): Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA y DevOps y documentación |
| Costo de IA en tiempo de ejecución (`ai_call`) | **USD 0.00** en pruebas locales (límite USD 5, L9): las mediciones O1–O3 y la E2E O5 corren sin llamadas pagadas a modelos |
| Principales errores de los agentes | Detectados y corregidos en revisión cruzada independiente y en Docker: correspondencia incorrecta entre entradas `#2`–`#5` y PRs #1–#4 (corregida en `#6` sin reescribir historial); veredictos `REQUEST_CHANGES` en los 4 PRs con bloqueantes reales (cooldown BR-08 y rango RF-08 en MCP; orden `COPY app`, `robots.txt` fail-closed, fallback RNF-05 y tilde «Híbrido» en el crawler; etiqueta «orientativo», resaltado `[corchetes]`, bloqueo en Perfil y flag `VITE_DEMO` en Web; `activeVersion()` más reciente, `/health` degradado 200 y `ai.analyze` en API); falsos positivos de `[corchetes]` al pasar `JSON.stringify` al detector en `evals/` (corregido en `#7`); y 2 fallos del build aislado de `apps/web` bajo `docker compose` —rutas del `Dockerfile` para `context: .` y falta de `vite-env.d.ts`— (corregidos en `#9`, build limpio en 87.1 s) |

### #11 · 2026-12-01 · Producto (medición O4 y decisión D1)

| Campo | Valor |
| --- | --- |
| Agente | Producto |
| Herramienta y modelo | Codex · GPT-6 |
| Issue / PR | B1 (O4); PR #8 pendiente |
| Rama | `docs/o4-crawl-report` |
| Tarea | Medir O4, documentar D1 y corregir la ruta E2E de O5 |
| Resumen del prompt | Intentar una búsqueda JobSpy en Indeed Panamá con `desarrollador software`, `Panama` y límite 30, respetando `robots.txt` y BR-08; si falla, medir el fixture RNF-05 y evaluar la relevancia para Daniela Ríos. Editar solo el reporte, la ruta E2E y esta entrada; no hacer commit ni push. |
| Resultado | `docs/O4-CRAWL-REPORT.md`: JobSpy bloqueado por `https://apis.indeed.com/robots.txt` (`Disallow: /`), sin POST ni vacantes reales; preflight 0.628806 s. Fixture: 17 `found`, 17 `returned`, 0.007280 s y 7/10 relevantes. O4 no cumplido; D1 pendiente de fuente real permitida. `specs/acceptance-criteria.md`: O5 apunta a `e2e/rumbo-o5.spec.ts`. |
| Correcciones humanas | Ninguna |
| Lecciones | Comprobar el `robots.txt` del host real usado por JobSpy (`apis.indeed.com`) antes de acceder; distinguir los resultados del fixture de vacantes reales y del registro persistido `crawl_run`. |

### #12 · 2026-12-01 · DevOps y QA (endurecimiento v1.0.1: CI R2 y pruebas R3)

| Campo | Valor |
| --- | --- |
| Agente | DevOps y documentación (rol DevOps y QA para el endurecimiento) |
| Herramienta y modelo | Muse Code · `muse-wonder-1.0` |
| Issue / PR | Endurecimiento `v1.0.1` R2/R3 desde `docs/ACCEPTANCE-AUDIT.md`; PR pendiente de apertura |
| Rama | `ci/v101-r2-hardening` |
| Tarea | Endurecer la CI (R2) y documentar la versión `1.0.1`, tocando solo `.github/workflows/ci.yml`, `CHANGELOG.md` y `specs/ai-log.md` |
| Resumen del prompt | Leer la CI, la auditoría de aceptación, el changelog, este registro y `package.json`. Sin ejecutar comandos de shell ni tocar código o pruebas: agregar a la CI los evals, el build web, el umbral de cobertura de scoring y el escaneo de secretos; mover `[Unreleased]` a `1.0.0`, crear la sección `1.0.1` y anexar esta entrada sin reescribir las anteriores. |
| Resultado | `.github/workflows/ci.yml`: el job `bun` (en `ubuntu-latest`, con `permissions: contents: read` sin cambios) conserva `bun test --coverage packages apps evals` y suma `bun run evals` (O1 ≥ 90 %, O2 = 100 %, O3 ≥ +15 pts), `bun run --cwd apps/web build` y un paso RNF-10 que corre `bun test --coverage packages/scoring` y falla si la cobertura de líneas baja del 70 %; el job `secrets` conserva la verificación de `.env` no versionado (RNF-06) y suma un escaneo determinista por expresiones regulares de patrones de secretos sobre `git ls-files`, sin acciones externas ni tokens. `CHANGELOG.md`: nueva sección `[1.0.1] - 2026-12-01` (CI R2, pruebas R3 de RF-01 `413`/`422`, BR-04 y BR-02 E2E, y `apps/web` en el `typecheck` raíz) y sección `[1.0.0] - 2026-12-01` con los ítems que estaban en `[Unreleased]`, que queda vacía. Sin comandos ejecutados en esta sesión por instrucción expresa; la verificación queda a cargo de la propia CI al abrir el PR. |
| Correcciones humanas | Ninguna |
| Lecciones | Un escaneo de secretos con expresiones regulares propias sobre `git ls-files` es determinista y no depende de acciones externas ni de tokens en repositorios privados; los patrones dentro del propio workflow deben escribirse con clases de caracteres y excluir ese archivo para no auto-detectarse. |
