# Rumbo: criterios de aceptación

Fuente: PRD §2, §4, §5 y §5.1. Cada requisito tiene su criterio y la suite que lo prueba. Un requisito **Must** está terminado solo cuando su prueba existe y pasa en CI (RNF-11).

## 1. Suites de prueba

Rutas previstas; si una ruta cambia, se actualiza aquí en el mismo PR.

| Clave | Nivel | Herramienta | Ruta | Corre en CI |
| --- | --- | --- | --- | --- |
| `U-SCORING` | Unitarias | `bun test` | `packages/scoring/test/` | Sí |
| `U-SHARED` | Unitarias | `bun test` | `packages/shared/test/` | Sí |
| `U-API` | Unitarias | `bun test` | `apps/api/test/unit/` | Sí |
| `U-WEB` | Componentes | `bun test` + Testing Library | `apps/web/src/**/*.test.tsx` | Sí |
| `U-CRAWLER` | Unitarias | pytest | `services/crawler/tests/` | Sí |
| `I-API` | Integración | `bun test` + PostgreSQL de prueba | `apps/api/test/integration/` | Sí |
| `I-MCP` | Integración | `bun test` | `apps/mcp/test/` | Sí |
| `E2E` | Extremo a extremo | Playwright | `e2e/` | Sí |
| `EVAL` | Evals de IA | Script propio | `evals/` | Con fixtures en CI; contra el modelo real a mano antes de integrar un cambio de prompt |
| `CI` | Pipeline | GitHub Actions | `.github/workflows/` | Sí |
| `MANUAL` | Revisión | Lista de verificación | Plantilla del PR | Antes de `v1.0.0` |

Las pruebas que dependen de la IA usan respuestas grabadas (fixtures) en CI.

## 2. Requisitos funcionales

### M1. Perfil

| ID | Prioridad | Criterio de aceptación | Suite |
| --- | --- | --- | --- |
| RF-01 | Must | Acepta PDF ≤ 5 MB y ≤ 4 páginas; rechaza otro formato (`415`), > 5 MB (`413`) y > 4 páginas (`422`) con mensaje en español | `I-API`, `E2E` |
| RF-02 | Must | Un PDF con < 100 palabras extraídas responde `422 PDF_SCANNED` y no crea filas | `U-API`, `I-API` |
| RF-03 | Must | La salida del Extractor pasa el esquema `Profile`; con fixture inválido se reintenta una vez y luego `AI_INVALID_OUTPUT` (BR-04) | `U-SHARED`, `I-API`, `EVAL` |
| RF-04 | Must | Cada campo es editable; «Guardar versión» crea `cv_version` con `number + 1` y `source = edit` | `I-API`, `E2E` |
| RF-05 | Should | Los campos en `low_confidence` se muestran con «Revisa este dato» | `U-WEB` |

### M2. Evaluación

| ID | Prioridad | Criterio de aceptación | Suite |
| --- | --- | --- | --- |
| RF-06 | Must | Puntaje 0–100 con las 8 categorías de la tabla 4.5; el mismo texto da el mismo puntaje en 100 corridas | `U-SCORING` |
| RF-07 | Must | Bandas exactas en los límites: 49 Bajo, 50 Medio, 69 Medio, 70 Bueno, 84 Bueno, 85 Competitivo | `U-SCORING`, `U-WEB` |
| RF-08 | Must | Entre 3 y 12 hallazgos, cada uno con dimensión, severidad, cita, problema y sugerencia | `U-SHARED`, `EVAL` |
| RF-09 | Must | Un hallazgo cuya cita no aparece en el texto se descarta antes de guardar; `discarded_quotes` lo cuenta | `U-API`, `EVAL` |
| RF-10 | Must | El plan está ordenado alta → media → baja y cada acción tiene `category` válida | `U-API`, `I-API` |
| RF-11 | Must | Aplicar una sugerencia y guardar crea una versión y marca el hallazgo `aplicado`; sin guardar no se crea versión (BR-02) | `I-API`, `E2E` |
| RF-12 | Must | Tras guardar, el nuevo puntaje y `delta` llegan en < 2 s | `I-API` (tiempo medido), `E2E` |
| RF-13 | Should | `GET /cv/versions` lista versiones con fecha y puntaje, de la más reciente a la más antigua | `I-API`, `U-WEB` |
| RF-14 | Should | El botón copia al portapapeles el texto de la versión actual | `E2E` |

### M3. Radar de vacantes

| ID | Prioridad | Criterio de aceptación | Suite |
| --- | --- | --- | --- |
| RF-15 | Must | El término se sugiere desde el perfil y la ubicación por defecto es Panamá | `U-WEB`, `I-API` |
| RF-16 | Must | Una corrida guarda ≤ 50 vacantes y solo las nuevas; una URL repetida se actualiza (BR-07); segunda corrida en < 60 s responde `429` (BR-08) | `U-CRAWLER`, `I-API`, `I-MCP` |
| RF-17 | Must | Compatibilidad 0–100 con los 4 componentes de la tabla 4.6; determinista | `U-SCORING` |
| RF-18 | Must | Para el top 10: exactamente 3 coincidencias y 0 a 3 brechas, cada una con una habilidad que existe en el perfil o en la vacante; fuera del top 10 responde `409` | `U-SHARED`, `I-API`, `EVAL` |
| RF-19 | Should | Una vacante pegada se guarda y puntúa igual que una del crawler | `I-API` |
| RF-20 | Should | `GET /jobs` ordena por `score` o `date` y filtra por `modality` y `min_score` | `I-API`, `E2E` |

### M4. Tablero Kanban

| ID | Prioridad | Criterio de aceptación | Suite |
| --- | --- | --- | --- |
| RF-21 | Must | «Guardar en el tablero» crea una tarjeta en «Por aplicar» con `job_id` | `I-API`, `E2E` |
| RF-22 | Must | Tarjeta a mano con empresa, puesto, enlace, fecha y notas; `job_id` nulo | `I-API`, `E2E` |
| RF-23 | Must | Mover entre Por aplicar, Aplicada, Entrevista y Descartada registra un `application_event` con fecha | `I-API`, `E2E` |
| RF-24 | Must | El detalle muestra vacante, compatibilidad, notas e historial de estados | `U-WEB`, `E2E` |
| RF-25 | Could | Arrastrar y soltar con dnd-kit; los botones ← / → siguen funcionando | `E2E` |

## 3. Requisitos no funcionales

| ID | Criterio de aceptación | Suite |
| --- | --- | --- |
| RNF-01 | `docker compose up` levanta db, api, web, crawler y mcp desde cero en < 3 min; `GET /health` responde `ok` | `CI` (job de Compose), `MANUAL` en máquina limpia |
| RNF-02 | Puntajes en < 2 s; extracción y revisión adversarial en < 30 s en los 10 CV de prueba | `I-API`, `EVAL` |
| RNF-03 | Una corrida del crawler en < 60 s (`finished_at − started_at`) | `I-API`, log de `crawl_run` |
| RNF-04 | Haiku 5.5 por defecto; cada llamada crea una fila en `ai_call` con costo; total ≤ USD 5 | `I-API`, reporte de costo |
| RNF-05 | Con la clave de API inválida, el puntaje ATS, la compatibilidad y el tablero siguen respondiendo | `I-API`, `E2E` |
| RNF-06 | La clave solo existe en el servidor y en `.env` (ignorado por Git); escaneo de secretos en verde | `CI` (gitleaks), `MANUAL` |
| RNF-07 | Los CV están en un volumen privado; su contenido nunca aparece en logs | `U-API` (el logger redacta), `MANUAL` |
| RNF-08 | «Borrar todos mis datos» deja todas las tablas vacías y el volumen sin archivos | `I-API`, `E2E` |
| RNF-09 | Zod en cada endpoint; cuerpo limitado; contenedores sin usuario root | `I-API`, `MANUAL` (Dockerfiles) |
| RNF-10 | Cobertura ≥ 70 % en `packages/scoring` | `U-SCORING` con `bun test --coverage`, umbral en `CI` |
| RNF-11 | Lint, tipos, pruebas, evals y build en verde para integrar a `main` | `CI` + protección de rama |
| RNF-12 | Español, responsivo desde 360 px, contraste WCAG AA, navegación por teclado | `E2E` con `@axe-core/playwright`, Lighthouse `MANUAL` |
| RNF-13 | TypeScript estricto; esquemas compartidos en `packages/shared` | `CI` (`tsc --noEmit`) |
| RNF-14 | Logs JSON con `request_id`; `X-Request-Id` en cada respuesta | `U-API`, `I-API` |

## 4. Objetivos específicos

| ID | Meta | Cómo se mide | Suite / evidencia |
| --- | --- | --- | --- |
| O1 | ≥ 90 % de campos del perfil correctos | 10 CV de prueba con valores esperados | `EVAL` (`evals/extraction`) |
| O2 | 100 % de los hallazgos citan una línea existente | Validación automática de citas | `EVAL` (`evals/review`), `U-API` (RF-09) |
| O3 | +15 puntos promedio tras aplicar el plan | Antes y después en los 10 CV | `EVAL` (`evals/improvement`) |
| O4 | ≥ 20 vacantes reales por búsqueda; ≥ 6 de las 10 primeras relevantes | Corrida del crawler y revisión manual | `crawl_run` + `MANUAL` (reporte de D1) |
| O5 | Una tarjeta recorre las 4 columnas | Prueba E2E | `E2E` (`e2e/rumbo-o5.spec.ts`) |
| O6 | 7 agentes con rol; ≥ 50 % de los PRs con participación de agente | Historial de Git y AI Development Log | Trailers `Agent:` en `git log`, resumen final de `specs/ai-log.md` |

## 5. Definición de terminado

Ver PRD §7.6: todos los Must pasan su criterio; O1 a O6 tienen su medición documentada; `docker compose up` funciona en una máquina limpia; y todos los entregables de la guía están en el repositorio.
