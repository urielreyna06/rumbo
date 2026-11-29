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

## Resumen al cierre

Se completa el 13 de diciembre (PRD §7.1).

| Indicador | Valor |
| --- | --- |
| PRs totales | — |
| PRs con participación de agente | — (meta ≥ 50 %, O6) |
| PRs solo humanos | — |
| Agentes con rol que participaron | — (meta 7, O6) |
| Costo de IA en tiempo de ejecución (`ai_call`) | — (límite USD 5, L9) |
| Principales errores de los agentes | — |
