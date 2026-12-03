## Auditoría Final de Aceptación — Rumbo v1.0.0 (Agent: Revisor / Claude Code)

**Dictamen:** GO con observaciones

El código y las pruebas están listos para el tag. Aun así, la definición de terminado (`acceptance-criteria.md` §5) exige que O1–O6 tengan su medición documentada, y hoy faltan la de O4 y el resumen de O6. Esos dos puntos (B1 y B2) deben cerrarse antes de crear `v1.0.0`. Esta auditoría es de solo lectura: no se modificó ningún archivo ni se agregó entrada a `ai-log.md`.

### Cumplimiento O1–O6

| ID | Meta | Evidencia | Estado |
|---|---|---|---|
| O1 | ≥ 90 % de campos correctos | `bun run evals` da 100.0 %. Pero `evals/run.ts:23` (`extractProfile`) es un parser heurístico propio del eval, aplicado a 10 CV sintéticos generados por `evals/_generate.py`. No mide el Extractor con IA. | ⚠️ Cumple solo con fixtures |
| O2 | 100 % de hallazgos con cita real | Da 100 % / 100 %. `validateFindings` descarta las citas inventadas; también lo prueban `apps/mcp/test/mcp.test.ts:157` y `api.test.ts:125`. | ✅ |
| O3 | +15 pts promedio | Da +34.0 pts. El perfil "mejorado" lo escribe el generador del fixture, no sale de aplicar el plan real. | ⚠️ Cumple solo con fixtures |
| O4 | ≥ 20 vacantes reales y ≥ 6/10 relevantes | El crawler usa por defecto `FixtureJobSourceAdapter`. Existen adaptadores JobSpy (Indeed) y Scrapling, pero no hay reporte de D1 ni `crawl_run` real documentado. | ❌ Sin medir |
| O5 | Una tarjeta recorre las 4 columnas | `e2e/rumbo-o5.spec.ts` pasa (1/1, 19.8 s) contra la API y la web reales. | ✅ |
| O6 | 7 roles; ≥ 50 % de PRs con agente | El `ai-log` registra los 7 roles. En `git log`, los trailers `Agent:` solo muestran 5 (Arquitecto, Desarrollador, DevOps, QA, UX/UI); Producto y Revisor no aparecen. La tabla "Resumen al cierre" (`ai-log.md:164-171`) está vacía. | ⚠️ Pendiente |

### Cumplimiento BR-01..BR-08 y RNF clave

- [~] **BR-01**: se descartan las citas inventadas y se rechazan los `[corchetes]` en los perfiles mejorados. Falta el eval "toda habilidad del Profile aparece en el CV".
- [~] **BR-02**: la API crea versiones solo con acción explícita. El E2E no prueba que aplicar un hallazgo sin guardar deja 0 versiones.
- [x] **BR-03**: la API y el MCP afirman `label: "orientativo"` (`api.test.ts:120,141,150`). Falta la prueba de componente.
- [ ] **BR-04**: no hay prueba con fixture inválido que verifique 2 llamadas, `AI_INVALID_OUTPUT` y 0 filas.
- [x] **BR-05**: el scoring es determinista y las bandas exactas están probadas (`ats.test.ts:32`). El puntaje sale aunque no haya IA (`api.test.ts:112`, RNF-05).
- [x] **BR-06**: el E2E afirma que no existe un botón «Postular».
- [x] **BR-07**: upsert por URL probado en la API, el MCP y el crawler (normalización de URL).
- [x] **BR-08**: `429 CRAWL_RATE_LIMITED` probado en la API, el MCP y el crawler, junto con el tope de 50.
- [x] **RNF-01**: 5/5 servicios en 87.1 s y health 200, pero solo verificado a mano. No hay job de Compose en CI.
- [~] **RNF-06**: CI verifica que ningún `.env` esté versionado; falta gitleaks.
- [x] **RNF-09**: los 4 servicios propios corren como `user: 10001` (no root) y la red `private` es `internal`.
- [ ] **RNF-10**: CI corre `--coverage`, pero no hay umbral de 70 % en `packages/scoring`.
- [~] **RNF-11 / RNF-13**: CI está en verde, pero no corre lint, E2E, build ni Compose. El script `typecheck` excluye `apps/web`.

### Brechas o riesgos residuales antes de la defensa (16 dic)

1. **B1 (bloqueante): O4 sin medición.** Falta una corrida real con `source=indeed` o `scrapling` que registre `finished_at − started_at`, el conteo de vacantes (≥ 20) y una revisión manual del top 10 (≥ 6 relevantes), guardada como reporte en `specs/` o `docs/`. Si la fuente bloquea el acceso, hay que declararlo en el entregable.
2. **B2 (bloqueante): falta la evidencia de O6.** Hay que llenar la tabla "Resumen al cierre" del `ai-log`. Además, los commits `0e35750` y `1c667b8` entraron directo a `main` sin PR. Eso baja el porcentaje de PRs con agente, contradice el flujo de RNF-11 y conviene declararlo. Para que los 7 roles consten también en Git, Producto y Revisor deberían tener al menos un commit o una revisión de PR atribuible.
3. **R1 (recomendación alta): O1–O3 se miden con datos sintéticos.** Hay que declararlo en la defensa. Lo ideal es una corrida contra el modelo real (Haiku) sobre los 10 CV, con su costo registrado en `ai_call` (RNF-04, ≤ USD 5).
4. **R2 (recomendación): al CI le faltan suites que la spec dice que corren ahí.** Son E2E, el job de Compose, gitleaks, el umbral de cobertura de 70 % y el typecheck de `apps/web` (el error de `vite-env` solo apareció en el build de Docker). Tampoco existen las suites `U-SHARED`, `U-WEB` ni `I-API` con PostgreSQL; la API se prueba con un store en memoria.
5. **R3 (recomendación): faltan pruebas de requisitos Must.**
   - RF-01: los casos `413` (> 5 MB) y `422` (> 4 páginas).
   - BR-04: el reintento de la IA.
   - RF-12: puntaje y `delta` en < 2 s, medido.
   - BR-02: el caso sin guardar, en el E2E.
   - Además, `acceptance-criteria.md:99` cita `e2e/tablero.spec.ts`, pero el archivo real es `e2e/rumbo-o5.spec.ts`. Hay que corregir la ruta.

---

## Auditoría Final de Aceptación — Rumbo v1.2.5 (Agent: Revisor / Claude Code)

**Dictamen:** GO con observaciones

Rumbo v1.2.5 puede ir a la defensa, pero no con un "GO" limpio. Funcionalidad, pruebas y CI están en verde: 85/85 pruebas Bun, 28/28 de pytest en el crawler, typecheck de 5 proyectos y build de `apps/web` con exit 0, y la corrida de CI #46988334030 en `success`. Las 10 HU están cerradas. Lo que impide el "GO" limpio es que el propio `docs/O4-CRAWL-REPORT.md:62` declara **O4 abierto**. Según `acceptance-criteria.md:104`, O1–O6 deben estar *medidos y documentados*, y eso ya se cumple. Lo que no se cumple es la meta de relevancia de O4. Esta auditoría es de solo lectura: no se modificó ningún archivo ni se ejecutaron comandos.

### Delta respecto a v1.0.0 (cierres logrados)

- **B1 → cerrado como medición, no como meta.** Una corrida real con `source=multi` (Remotive + Arbeitnow) trajo 20 vacantes reales en 3.08 s y ninguna de fixtures, así que la cantidad ✅ se cumple. La relevancia manual dio **1/10 provisional** (0/10 con encaje junior), frente a la meta de ≥ 6/10 ❌. La corrida se hizo con `TestClient` y no quedó ninguna fila en `crawl_run`. La ruta de Indeed quedó descartada por `robots.txt` y está documentada.
- **B2 → cerrado parcialmente.** La tabla "Resumen al cierre" ya existe (`ai-log.md:216-227`), pero se quedó en v1.0.0: dice "5 PRs (#1–#5), 5 de 5". Hoy los PRs llegan al #31. Además, las entradas `#11` y `#12` aparecen después del resumen y fuera de orden. No verifiqué en `git log` que haya trailers `Agent: Producto` y `Agent: Revisor`, porque no se ejecutaron comandos.
- **R2 → cerrado casi por completo (v1.0.1).** CI ya corre los evals, el build web, la cobertura de `packages/scoring` ≥ 70 % y un escaneo de secretos por regex, y el typecheck ya incluye `apps/web`. Siguen fuera de CI el E2E (`test:e2e`) y el smoke de `docker compose`.
- **R3 → cerrado casi por completo (v1.0.1).** Ya hay pruebas para RF-01 (`413`/`422`), BR-04 (2 llamadas, `AI_INVALID_OUTPUT`, 0 filas) y BR-02 sin guardar en el E2E. La ruta en `acceptance-criteria.md:99` ya apunta a `e2e/rumbo-o5.spec.ts`. Falta la prueba con tiempo medido de **RF-12** (puntaje y `delta` en < 2 s).
- **HU-01..HU-10 → cerradas.** v1.1.0 cubre HU-01 a HU-04 (PRs #21–#24), v1.2.0 cubre HU-05 a HU-07 (PRs #25–#27) y v1.2.5 cubre HU-08 a HU-10 (PRs #28–#30, más el #31 de documentación). No quedan issues ni PRs abiertos.
- **R1 sigue abierto.** O1–O3 se siguen midiendo solo con CV sintéticos y un parser heurístico del eval, no con el Extractor de IA.

### Cumplimiento O1–O6 y BR-01..BR-08

| ID | Meta | Evidencia v1.2.5 | Estado |
|---|---|---|---|
| O1 | ≥ 90 % campos | 100.0 % (`bun run evals`, en CI) | ⚠️ Solo fixtures |
| O2 | 100 % citas reales | 100 % / 100 % | ✅ |
| O3 | ≥ +15 pts | +34.0 pts | ⚠️ Solo fixtures |
| O4 | ≥ 20 reales; ≥ 6/10 relevantes | 20 reales ✅; 1/10 relevantes ❌; sin `crawl_run` | ❌ Medido, no cumplido |
| O5 | Tarjeta recorre 4 columnas | `e2e/rumbo-o5.spec.ts` (local, no en CI) | ✅ |
| O6 | 7 roles; ≥ 50 % PRs con agente | 7 roles en `ai-log`; resumen desactualizado (5 PRs) | ⚠️ Actualizar |
| BR-01 | Sin datos inventados | Validación de citas, bloqueo de `[corchetes]`, anti-XSS en export (HU-09) | ✅ |
| BR-02 | Versión solo con acción explícita | E2E sin guardar → 0 versiones | ✅ |
| BR-03 | «orientativo» | API/MCP + `VersionDiff` (HU-03) | ✅ |
| BR-04 | Reintento IA | 2 llamadas, `AI_INVALID_OUTPUT`, 0 filas | ✅ |
| BR-05 | Scoring determinista | Bandas probadas; cobertura ≥ 70 % en CI | ✅ |
| BR-06 | Nunca postular | E2E sin «Postular»; `auto_send: false` (HU-08) | ✅ |
| BR-07 | Upsert por URL | API/MCP/crawler; dedupe en `multi` | ✅ |
| BR-08 | Tope 50 / `429` | API/MCP/crawler; respetado en búsquedas guardadas (HU-10) | ✅ |

### Checklist final para Uriel antes del 16 de diciembre

1. **Decide y declara O4.** Hay dos caminos:
   - Repetir la corrida con un filtro de nivel/categoría más estricto y, esta vez, persistir `crawl_run` con el stack Docker.
   - Declarar en la defensa y en el README que O4 cumple la cantidad pero **no** la relevancia (1/10).
   
   En cualquiera de los dos casos, `DEMO-SCRIPT.md:71,99` no debe sugerir que O4 se cumple.
2. **Actualiza el "Resumen al cierre" de `specs/ai-log.md`.** Debe reflejar los 31 PRs, el % real con agente, los 7 roles y el costo `ai_call`. Reordena las entradas `#11` y `#12`, y confirma con `git log` que Producto y Revisor tienen al menos un trailer `Agent:`.
3. **Ensaya la demo completa dos veces** sobre `docker compose up` limpio: una con `ANTHROPIC_API_KEY` y otra sin ella (fallback RNF-05). Antes, corre `bun run test:e2e`, porque O5 y BR-02 no corren en CI.
4. **Prepara la respuesta sobre la validez de las métricas.** O1–O3 se miden con datos sintéticos (R1), y RF-12 (< 2 s) y el smoke de Compose no están automatizados. Si tienes tiempo, haz una corrida con Haiku sobre los 10 CV con su costo registrado. Si no, dilo explícitamente.

