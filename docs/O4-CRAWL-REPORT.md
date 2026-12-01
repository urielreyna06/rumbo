# Medición O4 y decisión D1 — 2026-12-01

Consulta: `query="desarrollador software"`, `location="Panama"`, `limit=30`. Perfil de referencia: Daniela Ríos, desarrolladora junior de UTP con TypeScript, Node.js, React, SQL y Python. Una vacante se consideró relevante si su nivel y trabajo de desarrollo encajan razonablemente con ese perfil.

| Fuente / comando desde `services/crawler` | Inicio UTC | Fin UTC | Tiempo (`finished_at − started_at`) | `found` | `returned` tras BR-07 |
| --- | --- | --- | ---: | ---: | ---: |
| JobSpy 1.5.0 / Indeed Panamá: preflight de `https://apis.indeed.com/robots.txt` para `Indeed.api_url` | `2026-12-01T23:45:34.309213+00:00` | `2026-12-01T23:45:34.938019+00:00` | 0.628806 s | 0 | 0 |
| `FixtureJobSourceAdapter.fetch(query="desarrollador software", location="Panama", limit=30)` y `deduplicate_jobs(..., max_jobs=50)[:30]` | `2026-12-01T23:45:15.577417+00:00` | `2026-12-01T23:45:15.584697+00:00` | 0.007280 s | 17 | 17 |

**Fuente en vivo.** El adaptador JobSpy construye un POST a `https://apis.indeed.com/graphql`. El `robots.txt` de ese mismo host respondió HTTP 200 con `User-agent: *` y `Disallow: /`; `RobotFileParser.can_fetch('*', 'https://apis.indeed.com/graphql')` devolvió `False`. Por ello no se envió el POST ni se obtuvo un `crawl_run` en vivo. Los ceros indican que no hubo resultados observados, no una búsqueda exitosa con cero vacantes. La medición de 0.628806 s es solo la consulta de `robots.txt`, no el tiempo de una corrida del crawler ni una prueba de RNF-03. No se usó `StealthyFetcher`, evasión de CAPTCHA ni otra fuente.

**Fallback RNF-05.** Se ejecutó el adaptador de fixtures directamente en el entorno Python temporal, con la misma consulta y el límite BR-08. Las 17 vacantes son datos de demostración de Panamá; no son ofertas reales ni prueban que Indeed funcione. `found` cuenta la salida del adaptador y `returned` aplica deduplicación por URL (BR-07). No se levantó la API ni se escribió una fila en `crawl_run`.

### Relevancia manual de las primeras 10 vacantes del fixture

| Vacante | Empresa | Modalidad | Relevante | Motivo |
| --- | --- | --- | --- | --- |
| Desarrollador Frontend Junior (React) | TropiPay Labs | Híbrido | Sí | Junior; React y TypeScript. |
| Desarrollador Backend Junior (Node.js) | Banco Cuenca Azul | Híbrido | Sí | Junior; Node.js y PostgreSQL se alinean con Node.js y SQL. |
| Desarrollador Full Stack Junior | Pixel Canal Studio | Remoto | Sí | Junior; React, Node.js y TypeScript. |
| Ingeniero de Software Trainee | Grupo Mareas | Presencial | Sí | Nivel trainee; Python y SQL. |
| Desarrollador Python Junior | DataIstmo | Remoto | Sí | Junior; Python y desarrollo de API. |
| Desarrollador Web Junior | Seguros Bahía | Híbrido | Sí | Junior; desarrollo web con JavaScript. |
| Desarrollador Móvil Junior (React Native) | AppCanal | Remoto | Sí | Junior; TypeScript y base React transferible, aunque React Native es una brecha. |
| Desarrollador Backend (Java / Spring) | Banco Cuenca Azul | Presencial | No | Requiere Java/Spring; no consta en el perfil. |
| Desarrollador Frontend (Vue.js) | Comercio Digital PA | Remoto | No | Requiere Vue/Nuxt; no consta en el perfil. |
| Desarrollador de Software (C# / .NET) | Seguros Bahía | Híbrido | No | Requiere C#/.NET; no consta en el perfil. |

**Resultado de relevancia del fixture: 7/10.** La tabla conserva el orden devuelto por el adaptador; no es un ranking de compatibilidad.

**Veredicto O4 / D1:** medición documentada, **O4 no cumplido**: 0 vacantes reales accesibles frente a la meta de ≥ 20; 7/10 relevantes solo en datos de demostración, con 17 resultados para esta consulta. Indeed Panamá queda descartado como fuente de la entrega mientras su ruta de acceso esté prohibida; el fixture permite la demo RNF-05, pero no sustituye la validación de una fuente real. D1 sigue pendiente de una fuente permitida y una corrida real antes de declarar O4 aprobado.
