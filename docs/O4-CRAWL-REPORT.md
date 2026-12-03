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

## Nueva medición HU-04: APIs públicas (2026-12-01, hora de Panamá)

El bloque anterior es el registro histórico de Indeed y los fixtures; su veredicto corresponde solo a esa medición. Para esta nueva corrida se usó `TestClient(create_app()).post('/crawl', json={'query':'developer','location':'Panamá','source':'multi','limit':30})` desde `services/crawler`, con los adaptadores HTTP de Remotive y Arbeitnow. Fue **una sola llamada a `/crawl`**, que hizo una solicitud GET a cada API pública. No se usó navegador, scraping ni evasión de `robots.txt`. Remotive documenta sus parámetros `category`, `search` y `limit` en su [API oficial](https://github.com/remotive-com/remote-jobs-api); Arbeitnow describe su [API pública](https://www.arbeitnow.com/blog/job-board-api).

| Inicio UTC | Fin UTC | Tiempo medido | HTTP | `found` | `returned` | Fuentes reales | Fixtures |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| `2026-12-02T04:47:30.534594+00:00` | `2026-12-02T04:47:33.614354+00:00` | 3.079758 s | 200 | 20 | 20 | Remotive 16; Arbeitnow 4 | 0 |

`fallback_used=false`, `source="multi"`, `warning=null`. Los 20 resultados tienen URLs de las dos fuentes reales y se entregaron tras la deduplicación BR-07. En `multi`, el adaptador ya limita y deduplica antes de que `/crawl` calcule `found`; por tanto `found=20` **no mide el total bruto de filas de las APIs**. La prueba se hizo contra la instancia local FastAPI mediante `TestClient`; no se levantó el conjunto Docker ni se escribió una fila `crawl_run` en PostgreSQL.

### Relevancia manual de las primeras 10 vacantes reales

Criterio del O4: el trabajo debe ser de desarrollo de software y el nivel debe encajar razonablemente con Daniela Ríos, desarrolladora junior de UTP con TypeScript, Node.js, React, SQL y Python. Se conserva el orden real de respuesta; no se reordenaron resultados para mejorar la cifra.

| # | Vacante y empresa | Región | ¿Relevante? | Motivo |
| ---: | --- | --- | --- | --- |
| 1 | [Full-Stack Developer — Fluence International](https://remotive.com/remote-jobs/software-development/full-stack-developer-2091165) | Mundial | Sí, provisional | Trabajo full stack compatible en principio; el extracto no aclara nivel ni stack exigido. |
| 2 | [Produktspezialist:in — Creative Force](https://remotive.com/remote-jobs/customer-service/produktspezialist-in-german-speaking-2091212) | Europa / EMEA | No | Atención y asesoría en alemán, no desarrollo. |
| 3 | [WordPress Theme & Plugin Developer — Steward Web Development](https://remotive.com/remote-jobs/software-development/wordpress-theme-plugin-developer-2091179) | Américas / LATAM | No | Especialización WordPress y plugins no acreditada en el perfil. |
| 4 | [Content Reviewer — TELUS Digital](https://remotive.com/remote-jobs/all-others/content-reviewer-united-states-2091177) | EE. UU. | No | Revisión de contenido, no desarrollo; restricción geográfica. |
| 5 | [Tech Lead Full-Stack Rails Engineer — Mitre Media](https://remotive.com/remote-jobs/software-development/tech-lead-full-stack-rails-engineer-2069746) | EE. UU. / Canadá | No | Nivel lead y Rails fuera del perfil junior. |
| 6 | [Content Creator — Metics Media](https://remotive.com/remote-jobs/marketing/content-creator-youtube-2091173) | EE. UU. / Canadá | No | Creación de contenido, no desarrollo. |
| 7 | [Remote Office Assistant — Coalition Technologies](https://remotive.com/remote-jobs/marketing/remote-office-assistant-1680495) | Mundial | No | Asistencia administrativa, no desarrollo. |
| 8 | [Senior Data Engineer — Lemon.io](https://remotive.com/remote-jobs/data/senior-data-engineer-2091137) | LATAM y otras | No | Nivel senior y especialidad de datos. |
| 9 | [Customer Service Representative — ShyftOff](https://remotive.com/remote-jobs/customer-service/customer-service-representative-2091171) | EE. UU. | No | Atención al cliente, no desarrollo; restricción geográfica. |
| 10 | [Senior React Full-stack Developer — Lemon.io](https://remotive.com/remote-jobs/software-development/senior-react-full-stack-developer-2091136) | LATAM y otras | No | React encaja, pero exige nivel senior. |

**Resultado manual: 1/10 provisionalmente relevante; 0/10 con evidencia suficiente de encaje junior.** Aunque la solicitud a Remotive incluyó `category=software-dev`, la respuesta contenía vacantes de atención al cliente, marketing y otras categorías. Esto es un hecho observado en la corrida; no se atribuye una causa al servicio externo.

**Veredicto O4 actualizado:** se logró el umbral de cantidad (20 vacantes reales), pero **O4 sigue abierto**: no se alcanzó ≥ 6/10 de relevancia y esta medición no produjo un registro `crawl_run` en la base de datos. La interfaz y el informe deben distinguir estas vacantes reales de los fixtures de demostración. Las pruebas offline del crawler terminaron con 23 aprobadas antes de esta medición; después de los ajustes posteriores terminaron con 28 aprobadas.

## Medición O4 de `feat/o4-relevance-filter` — 2026-12-03

Se ejecutó **una sola** llamada a `TestClient(create_app()).post('/crawl', json={'query': 'software developer javascript python react', 'location': 'Panama', 'source': 'multi', 'limit': 30})`. Remotive y Arbeitnow se consultaron mediante sus APIs JSON públicas. No se usaron navegador, `StealthyFetcher`, evasión de CAPTCHA, Docker ni WSL2. Los enlaces son anuncios devueltos por las APIs; no se comprobó individualmente que cada anuncio siga abierto al momento de leer este informe.

| Inicio UTC | Fin UTC | Tiempo medido | HTTP | `found` | `returned` | Origen de los 30 entregados | Fallback |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| `2026-12-03T17:48:52.459286+00:00` | `2026-12-03T17:48:58.953395+00:00` | 6.494092 s | 200 | 30 | 30 | Remotive 3; Arbeitnow 27; fixtures 0 | `false` |

`found` mide la lista ya limitada por `MultiSourceAdapter`, no todas las filas recibidas de las APIs. El resultado fue deduplicado por URL (BR-07). No se creó un registro `crawl_run` en PostgreSQL; el tiempo es de `TestClient`, no una medición de `finished_at − started_at` de la base de datos. [Remotive documenta que su API devuelve anuncios activos](https://github.com/remotive-com/remote-jobs-api/blob/main/README.md) y [Arbeitnow indica que su API libre contiene principalmente puestos europeos](https://www.arbeitnow.com/blog/job-board-api).

### Revisión manual del top 10 observado

El criterio exige trabajo de desarrollo de software razonablemente accesible para Daniela Ríos, junior de UTP con TypeScript, JavaScript, React, Node.js, Python, SQL, Git y QA. «Provisional» indica que el título y el extracto no permiten confirmar nivel o requisitos completos.

| # | Vacante | Relevante | Motivo |
| ---: | --- | --- | --- |
| 1 | [Graduate Fire Engineer — Jensen Hughes](https://www.arbeitnow.co.uk/jobs/companies/jensenhughes/graduate-fire-engineer-2027-start-glasgow-264779) | No | Ingeniería de incendios en Glasgow, no desarrollo de software. |
| 2 | [Graduate Civil Engineer — Langan](https://www.arbeitnow.co.uk/jobs/companies/langanengineeringandenvironmentalservicesllc/graduate-civil-engineer-london-124210) | No | Ingeniería civil en Londres. |
| 3 | [Graduate Civil Engineer — Langan](https://www.arbeitnow.co.uk/jobs/companies/langanengineeringandenvironmentalservicesllc/graduate-civil-engineer-london-133464) | No | Segundo anuncio de ingeniería civil en Londres. |
| 4 | [Graduate Geotechnical Engineer — Langan](https://www.arbeitnow.co.uk/jobs/companies/langanengineeringandenvironmentalservicesllc/graduate-geotechnical-engineer-london-458459) | No | Ingeniería geotécnica en Londres. |
| 5 | [Full-Stack Developer — Fluence International](https://remotive.com/remote-jobs/software-development/full-stack-developer-2091165) | Sí, provisional | Remoto mundial; React y desarrollo full stack, pero el extracto no confirma nivel junior. |
| 6 | [Software Engineer, Core Infrastructure & Operations Platform — Genesis](https://www.arbeitnow.fr/jobs/companies/genesis/software-engineer-core-infrastructure-operations-platform-paris-france-202509) | No | Puesto en París centrado en robótica e infraestructura; no consta encaje junior ni acceso desde Panamá. |
| 7 | [Full Stack Software Engineer — BlitzSimple](https://www.arbeitnow.ch/jobs/companies/blitzsimple-sa/full-stack-software-engineer-produktentwicklung-kundenbetreuung-porza-42868) | No | El anuncio pide remoto en Europa y alemán C1/C2. |
| 8 | [Software Engineer, Robot Testing — Flink](https://www.arbeitnow.ch/jobs/companies/flink/software-engineer-robot-testing-zurich-378439) | No | Robótica en Zúrich; no consta encaje con el perfil junior web. |
| 9 | [Forward Deployed AI Engineer — advanced engineering GmbH](https://www.arbeitnow.com/jobs/companies/advanced-engineering-gmbh/forward-deployed-ai-engineer-multi-agent-systems-ai-venture-building-munich-164023) | No | IA aplicada y creación de negocio en Múnich, fuera del perfil y ubicación. |
| 10 | [Analytics Engineer — Dataiku](https://www.arbeitnow.fr/jobs/companies/dataiku/analytics-engineer-paris-434439) | No | Ingeniería analítica en París, no desarrollo web junior. |

**Resultado observado: 1/10 provisionalmente relevante; 0/10 con nivel junior confirmado. O4 sigue abierto.** Tras esta única corrida se corrigió el falso positivo de `Engineer` genérico y se penalizaron puestos presenciales fuera de Panamá. Esa versión final del ranking **no tiene validación live** por el límite de una corrida; sus pruebas offline sí pasaron (31/31). Un nuevo muestreo autorizado sería necesario para comprobar si logra ≥ 6/10 sin perder las ≥ 20 vacantes reales.
