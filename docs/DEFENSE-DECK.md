# Rumbo — Deck de defensa final

> **Uso:** 10 láminas · leer solo los bullets · la nota del orador no se proyecta.

---

## Slide 1 · Portada

# Rumbo

- Copiloto de postulación de empleo para Panamá
- **Universidad Tecnológica de Panamá · FISC**
- **Tópicos Especiales II · 1GS-241**
- **Uriel Reyna**
- **16 de diciembre de 2026**

> **Nota del orador:** «Soy Uriel Reyna y presento Rumbo, un copiloto que reúne CV, vacantes y seguimiento en un solo lugar.
> En 7 minutos muestro el problema, la solución en vivo y la evidencia medida.»

---

## Slide 2 · Problema y contexto en Panamá

- Desempleo nacional **10.4 %** — INEC, Encuesta de Mercado Laboral, septiembre 2025.
- Jóvenes de **15–29 años: 19.9 %** de desempleo, casi el doble del promedio nacional.
- Hoy la persona usa **3 herramientas desconectadas**: CV en un editor, portales de vacantes y hoja de cálculo o memoria.
- Consecuencia: CV enviado a ciegas frente al filtro ATS, consejos genéricos y cero aprendizaje por postulación.

> **Nota del orador:** «El grupo más golpeado es justo nuestro usuario: estudiantes y recién egresados.
> El dolor no es falta de esfuerzo, es falta de evidencia sobre qué cambiar y a qué postular.»

---

## Slide 3 · Propuesta de valor y reglas no negociables

- **Un solo ciclo:** Perfil → Evaluación → Radar → Tablero, sin saltar entre herramientas.
- **BR-01 · Sin inventar:** cada hallazgo cita una línea real del CV; si la cita no existe, se descarta.
- **BR-02 · Guardado explícito:** ningún cambio se guarda sin acción de la persona; `[corchetes]` bloquean el guardado.
- **BR-03 · Orientativo** y **BR-05 · Scoring determinista:** el número sale de reglas publicadas, nunca de la IA.
- **BR-06 · Nunca postular:** Rumbo recomienda y explica; postular es siempre acción humana, fuera del sistema.

> **Nota del orador:** «La IA extrae, señala y explica; las reglas calculan y la persona decide.
> Esas cinco reglas son el contrato de confianza del producto y se demuestran en vivo.»

---

## Slide 4 · Arquitectura de 4 capas + 5 servicios Docker

```text
Persona → [1 Presentación: web] → [2 API y reglas: api]
                                      ↓
                              [3 Agentes: mcp] → LLM
                                      ↓
                        [4 Datos e ingesta: db + crawler] → Portales
```

- **5 servicios:** `web` · `api` · `mcp` · `crawler` · `db` (PostgreSQL 17), orquestados con Docker Compose.
- La web solo habla con la API; la API accede a datos y crawler **solo vía MCP**.
- Seguridad: los 4 servicios propios corren **non-root `user: 10001`** (RNF-09).
- Red `private` con `internal: true`: sin exposición innecesaria entre contenedores.

> **Nota del orador:** «Cuatro capas, cinco contenedores: separar presentación, reglas, agentes y datos hace cada parte auditable.
> Non-root y red interna son decisiones de seguridad verificables en el Compose, no promesas.»

---

## Slide 5 · Flujo principal en vivo

- **Inicio → Perfil:** subir el PDF (≤ 5 MB, ≤ 4 págs.); perfil heurístico o con IA, editable y con campos dudosos marcados.
- **Evaluación ATS:** puntaje orientativo por 8 categorías + `VersionDiff` `v1 → v2` línea a línea al guardar una mejora.
- **Radar + Adaptador CV:** vacantes ordenadas por compatibilidad explicada; «Adaptar CV a esta vacante» bajo BR-01/BR-02.
- **Tablero Kanban DnD:** tarjeta por 4 columnas con notas e historial; **Simulador STAR** ES/EN desde la tarjeta.
- **Ajustes:** salud real `/health`, costo de IA acumulado y borrado total de datos.

> **Nota del orador:** «Sigo el caso de Daniela Ríos: un CV real recorre las seis pantallas sin salir del sistema.
> Si no hay clave de IA, el fallback determinista mantiene el flujo completo.»

---

## Slide 6 · Expansión más allá del alcance inicial

- **10/10 HUs cerradas** (`#11–#20`) entre `v1.1.0` y `v1.2.6`.
- `v1.1.0`: fallback determinista RNF-05 · Kanban DnD · ping `/health` + `VersionDiff` · fuentes en vivo.
- `v1.2.0`: Adaptador CV por vacante · Versión EN sin sobrescribir el original · Simulador STAR ES/EN.
- `v1.2.5–v1.2.6`: Export PDF / Portafolio HTML offline · Búsquedas programadas **opt-in** cada 24 h · E2E completa.

> **Nota del orador:** «Lo que el alcance inicial dejaba como trabajo futuro se entregó y se verificó.
> Cada HU fue un issue, una rama y un PR con agente identificado.»

---

## Slide 7 · Evidencia y métricas verificadas

- **O1 100 %** de campos (meta ≥ 90 %) · **O2 100 % / 100 %** citas válidas conservadas / inventadas rechazadas.
- **O3 +34.0 pts** promedio tras el plan (meta ≥ +15 pts), mismo motor de reglas antes/después.
- **O4:** corrida real documentada — **20 vacantes reales en 3.08 s** (`Remotive` + `Arbeitnow`, sin fixtures).
- **O5: 6/6 E2E Playwright** · **85/85 Bun tests** · **28/28 pytest** del crawler.
- Arranque Docker completo en **87.1 s** (meta < 180 s) · **CI verde**.

> **Nota del orador:** «Cada número tiene un comando o un reporte detrás: `bun run evals`, Playwright y el reporte O4.
> No son estimaciones de la presentación; son salidas medidas del repositorio.»

---

## Slide 8 · Ingeniería multiagente (O6)

- **7 roles** definidos en PRD §7.2 con trazabilidad en `git log`: Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA y DevOps y documentación.
- **22 PRs, 100 % con participación de agente** (meta ≥ 50 %); ningún agente hace merge: aprueba Uriel.
- La **revisión cruzada independiente** —sesión distinta a la del autor— atrapó bugs reales: cooldown BR-08, `robots.txt` fail-closed, `/health` degradado y 2 desajustes UI↔API.
- Registro sesión por sesión en `specs/ai-log.md` (`#1–#16`), con trailers `Agent: <rol>` y `Co-Authored-By:`.

> **Nota del orador:** «El proceso multiagente no es decorativo: dejó evidencia en Git y encontró defectos que el autor no vio.
> O6 se audita leyendo `git log` y el `ai-log`, no creyendo esta lámina.»

---

## Slide 9 · Honestidad técnica y límites

- **O1–O3 se miden con fixtures deterministas** (10 CV sintéticos), no con el extractor de IA en producción: se declara, no se disfraza.
- **O4:** cantidad cumplida (20 reales); la relevancia manual del top 10 sigue abierta según la auditoría.
- **Indeed descartado por `robots.txt`** (`Disallow: /` respetado); se usaron APIs públicas permitidas.
- Presupuesto de IA **≤ USD 5** para todo el proyecto; costo en pruebas locales: **USD 0.00** con fallback RNF-05.
- Trabajo futuro: **auth multiusuario** y **despliegue público** — hoy es una cuenta local en Docker.

> **Nota del orador:** «Prefiero declarar los límites a inflar las métricas: fixtures en O1–O3 y relevancia pendiente en O4.
> El sistema es honesto por diseño, y esta lámina aplica el mismo criterio a nuestro propio reporte.»

---

## Slide 10 · Cierre + preguntas probables del jurado

**Cierre:** «Rumbo convierte un CV a ciegas en un proceso con evidencia: puntaje por reglas, citas reales, vacantes explicadas y seguimiento visible — sin postular nunca por la persona.»

**1. ¿Por qué el puntaje no lo da la IA?** *(30 s)*
Porque debe ser reproducible y auditable: mismas entradas, mismo resultado (BR-05). La IA explica; las reglas calculan.

**2. ¿Cómo evitan que la IA invente?** *(30 s)*
Cada hallazgo cita una línea literal del CV y el backend descarta la cita que no exista (BR-01); O2 midió 100 % / 100 %.

**3. ¿Qué pasa sin clave de Anthropic?** *(30 s)*
El fallback determinista RNF-05 extrae el perfil y genera hallazgos con citas desde el propio PDF; la demo no se detiene.

**4. ¿Por qué no postula automáticamente?** *(30 s)*
Por BR-06: postular compromete a la persona. Rumbo deja el borrador listo y copiable; el envío es siempre humano.

**5. ¿Esto escala a producción?** *(30 s)*
Hoy es local y monousuario por alcance. El camino es auth multiusuario, despliegue público y más fuentes permitidas, sobre la misma arquitectura de 5 servicios.

> **Nota del orador:** «Gracias por su atención; Rumbo ya está verificado y documentado en el repositorio.
> Quedo atento a sus preguntas: cada respuesta de esta lámina se respalda en una regla, una prueba o un reporte.»
