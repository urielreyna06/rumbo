# Rumbo: reglas de negocio

Fuente: PRD §4.5, §4.6 y §4.7, y `design/README.md` («Reglas que la interfaz debe respetar»). Si este archivo y el PRD difieren, manda el PRD y se corrige este archivo en el mismo PR.

Cada regla tiene un ID estable. Las pruebas, los PRs y las revisiones citan el ID (por ejemplo, `BR-05`).

## 1. Reglas de negocio (BR)

| ID | Regla | Dónde se aplica | Cómo se verifica |
| --- | --- | --- | --- |
| BR-01 | La IA nunca agrega experiencia, títulos ni habilidades que no estén en el CV; solo sugiere reformulaciones de texto existente | Prompts del extractor y del revisor; validación posterior en `apps/api` | Evals: toda habilidad del `Profile` aparece en el texto del CV; las sugerencias con datos nuevos usan `[corchetes]` (regla UI-4) |
| BR-02 | Ningún cambio al CV se guarda sin una acción explícita de la persona | `PATCH /cv/current/profile`, `PUT /cv/current/text`; la web solo llama tras «Guardar versión» o «Guardar y recalcular» | E2E: aplicar un hallazgo sin guardar no crea versión |
| BR-03 | El puntaje ATS siempre se muestra con la etiqueta «orientativo» | Componentes `ScorePill`, `ScoreGauge` | Prueba de componente: el texto «orientativo» está presente en cada render del puntaje |
| BR-04 | Toda salida de la IA se valida con Zod; si falla, se reintenta una vez y luego se muestra un error sin guardar nada | Orquestador de agentes en `apps/api` | Prueba de integración con fixture inválido: 2 llamadas, respuesta `AI_INVALID_OUTPUT`, 0 filas nuevas |
| BR-05 | El puntaje ATS y el de compatibilidad son deterministas; la IA solo explica | `packages/scoring` (funciones puras, sin red ni reloj) | `bun test`: el mismo CV y la misma vacante dan siempre el mismo puntaje; funciona con la clave de API inválida (RNF-05) |
| BR-06 | Rumbo no postula ni contacta empresas en nombre de la persona | Toda la app; ningún endpoint envía datos a terceros salvo la consulta del crawler | Revisión de código; regla UI-2 |
| BR-07 | Una vacante se identifica por su URL; si ya existe, se actualiza en vez de duplicarse | Restricción `UNIQUE (url)` en `job`; `INSERT ... ON CONFLICT (url) DO UPDATE` | Prueba de integración: dos corridas con la misma URL dejan una sola fila |
| BR-08 | El crawler respeta un máximo de una corrida por minuto y 50 vacantes por corrida | `POST /crawl` y herramienta MCP `search_jobs` | Prueba de API: segunda corrida antes de 60 s responde `429 CRAWL_RATE_LIMITED`; ninguna corrida guarda más de 50 |

## 2. Puntaje ATS orientativo (tabla 4.5)

Ocho categorías con reglas deterministas en `packages/scoring`. La suma de pesos es 100. El puntaje final se redondea al entero más cercano; cada categoría se reporta con un decimal.

| # | Categoría | Clave | Peso | Regla |
| --- | --- | --- | --- | --- |
| 1 | Legibilidad | `readability` | 15 | Texto extraíble ≥ 300 palabras y < 2 % de caracteres no reconocidos. Cumple ambas: 15; si no, 0 |
| 2 | Secciones estándar | `sections` | 20 | 4 puntos por cada sección presente: contacto, resumen, experiencia, educación, habilidades |
| 3 | Contacto | `contact` | 10 | 2.5 puntos cada uno: correo válido, teléfono, ubicación, LinkedIn o GitHub |
| 4 | Logros cuantificados | `quantified` | 20 | Proporcional al % de viñetas de experiencia con un número; 50 % o más da 20 (`min(1, pct / 0.5) × 20`) |
| 5 | Verbos de acción | `action_verbs` | 10 | Proporcional al % de viñetas que inician con un verbo de la lista del proyecto; 70 % o más da 10 (`min(1, pct / 0.7) × 10`) |
| 6 | Fechas | `dates` | 10 | Cada experiencia y estudio tiene fecha de inicio y fin (o «Actual») en orden cronológico inverso. Proporcional a las entradas que cumplen |
| 7 | Habilidades | `skills` | 10 | 8 o más habilidades listadas da 10; proporcional por debajo (`min(1, n / 8) × 10`) |
| 8 | Longitud | `length` | 5 | Entre 300 y 900 palabras y máximo 2 páginas: 5; si no, 0 |
| | **Total** | | **100** | |

Notas de implementación:

- Sin viñetas de experiencia, las categorías 4 y 5 valen 0 (no hay división por cero).
- La lista de verbos de acción y la de sinónimos de habilidades se definen en la decisión D4 (PRD §8.2) y viven versionadas en `packages/scoring`.
- La IA no participa en este cálculo (BR-05).

### Bandas

| Banda | Rango | Token de color (`design/tokens.css`) |
| --- | --- | --- |
| Bajo | 0–49 | `sev-high` |
| Medio | 50–69 | `sev-mid` |
| Bueno | 70–84 | `accent` |
| Competitivo | 85–100 | `ok` |

Los límites son inclusivos: 49 es Bajo, 50 es Medio, 84 es Bueno, 85 es Competitivo. La barra de cada categoría usa los mismos cortes sobre su porcentaje obtenido.

## 3. Compatibilidad con una vacante (tabla 4.6)

| # | Componente | Clave | Peso | Regla |
| --- | --- | --- | --- | --- |
| 1 | Cobertura de habilidades | `skills` | 60 | % de habilidades requeridas por la vacante que están en el perfil, con coincidencia normalizada (minúsculas, sin tildes ni signos) y sinónimos de la lista del proyecto |
| 2 | Similitud de texto | `similarity` | 20 | Similitud coseno TF-IDF entre la descripción de la vacante y el texto del CV, × 20 |
| 3 | Ubicación | `location` | 10 | 10 si es Panamá o remoto; 0 en otro caso |
| 4 | Experiencia | `experience` | 10 | 10 si los años del perfil cumplen los requeridos; proporcional si no (`min(1, años_perfil / años_requeridos) × 10`). Sin requisito de años: 10 |
| | **Total** | | **100** | |

- Las habilidades requeridas las extrae el agente Analista de vacantes **una sola vez por vacante** y se guardan en `job.required_skills_json`.
- Si la vacante no tiene habilidades requeridas extraídas (IA caída), el componente 1 vale 0 y la respuesta lo indica (`skills_pending: true`); el resto se calcula igual (RNF-05).
- La explicación (3 coincidencias y hasta 3 brechas) solo se genera para el top 10 (L8, RF-18).

## 4. Reglas de la interfaz (UI)

Fuente: `design/README.md`.

| ID | Regla | Relación |
| --- | --- | --- |
| UI-1 | Ningún cambio al CV se guarda sin una acción explícita («Guardar versión», «Guardar y recalcular») | BR-02 |
| UI-2 | Ningún botón dice «Postular»; los enlaces llevan a la fuente y el tablero solo registra el avance | BR-06 |
| UI-3 | El puntaje siempre va acompañado de «orientativo» | BR-03 |
| UI-4 | Las sugerencias que requieren datos usan `[corchetes]`; Rumbo no inventa cifras y no permite guardar con corchetes pendientes | BR-01 |

La regla UI-4 también se valida en la API: `PUT /cv/current/text` rechaza un texto con marcadores `[...]` sin completar (`422 PENDING_PLACEHOLDERS`).

## 5. Límites del sistema relacionados

L1 (solo PDF con texto), L2 (≤ 5 MB y ≤ 4 páginas), L7 (≤ 50 vacantes por corrida, deduplicación por URL), L8 (explicación solo para el top 10), L9 (≤ USD 5 de IA) y L10 (puntaje orientativo). Ver PRD §3.
