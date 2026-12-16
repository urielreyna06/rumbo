# Rumbo: PRD del proyecto final

Nov 28, 2026 · @Uriel Reyna

## 1. Contexto y requisitos del curso

Rumbo es el proyecto final de Tópicos Especiales II (1GS-241, II 2026, Prof. Regis Rivera), aprobado por el profesor. La entrega cierra el **16 de diciembre a las 5:30 p. m.** en MS Teams, y la presentación es ese mismo día a las 6:30 p. m. en el salón 3-320.

La guía pregunta cómo usar IA con multiagentes para acelerar el ciclo completo de desarrollo sin sacrificar calidad. Por eso este PRD cubre dos cosas: el producto (Rumbo) y el proceso con agentes que lo construye.

| Requisito de la guía | Cómo lo cumple Rumbo | Sección |
| --- | --- | --- |
| Tema libre con necesidad definida y arquitectura de alto nivel enviada | Propuesta aprobada; arquitectura original y final en `specs/architecture.md` | 2, 6 |
| Ciclo: idea, requerimientos, backlog, UX/UI, arquitectura, desarrollo, code review, testing, deployment, feedback | Una fase del plan por etapa, con su evidencia | 7 |
| Multiagentes con un rol por agente; el estudiante dirige | Seis agentes de desarrollo con rol, entradas y salidas definidas | 7.2 |
| MCP si se integra IA generativa | Servidor MCP propio de Rumbo con las herramientas del agente | 6.3 |
| Skills y markdowns | `AGENTS.md`, `CLAUDE.md` y skills del proyecto en `.claude/skills/` | 7.2 |
| Repositorio Git con branches, issues, PRs y commits identificables (humano o agente) | Convención de ramas, plantillas de issue y PR, y trailers de autoría | 7.3 |
| Pruebas unitarias y automatizadas | `bun test`, pytest, Playwright y evals de IA en CI | 5 |
| Modelo de datos, diagrama final, README, historial de cambios | `specs/data-model.md`, `specs/architecture.md`, `README.md`, `CHANGELOG.md` | 6, 7 |
| AI Development Log | `specs/ai-log.md`, una entrada por sesión de agente | 7.4 |
| Specs: outcome, architecture, business-rules, api, acceptance-criteria, ai-log | Carpeta `specs/` con esos seis archivos más `data-model.md` | 7.4 |
| Presentación de 4 min, máx. 5 láminas, demo y preguntas | Guion de 5 láminas y demo ensayada | 7.5 |

**Calificación:** 40 % repositorio, specs, aplicación y temas aplicados; 60 % presentación y respuestas. Las respuestas pesan mucho, así que cada decisión técnica de este PRD tiene una justificación breve que se pueda defender.

## 2. Problema, objetivos y usuarios

**Problema.** Buscar empleo obliga a usar herramientas dispersas: el CV, los portales de vacantes y hojas de cálculo para el seguimiento. Muchos CV no superan los filtros automáticos (ATS), y la persona no sabe por qué ni qué cambiar.

**Propuesta de valor.** Rumbo evalúa el CV con un puntaje orientativo basado en benchmarks de ATS y una revisión adversarial que cita líneas del documento. Propone un plan de mejora y recalcula el puntaje al aplicar cambios. Busca vacantes en Panamá, calcula su compatibilidad con el CV y las organiza en un tablero Kanban.

**Objetivo general.** Entregar el 16 de diciembre una aplicación web funcional, desplegable con Docker Compose, construida con un proceso multiagente documentado y verificable.

**Objetivos específicos medibles**

| ID | Objetivo | Meta | Cómo se mide |
| --- | --- | --- | --- |
| O1 | Extraer el perfil de un CV en PDF | ≥ 90 % de campos correctos | Evals con 10 CV de prueba y valores esperados |
| O2 | Evaluar el CV con puntaje y hallazgos | 100 % de los hallazgos citan una línea existente | Validación automática de citas en las evals |
| O3 | Mejorar el CV con el plan propuesto | +15 puntos promedio tras aplicar el plan | Antes y después en los 10 CV de prueba |
| O4 | Encontrar vacantes compatibles en Panamá | ≥ 20 vacantes reales por búsqueda; ≥ 6 de las 10 primeras relevantes | Corrida del crawler y revisión manual |
| O5 | Dar seguimiento a postulaciones | Una tarjeta recorre las 4 columnas | Prueba E2E |
| O6 | Demostrar el proceso multiagente | 7 agentes con rol; ≥ 50 % de los PRs con participación de agente | Historial de Git y AI Development Log |

**Usuario objetivo.** Una persona que busca empleo en Panamá, con un CV en PDF y conocimientos básicos de computación. Para la demo: un estudiante o recién egresado de carreras de software.

**Historias de usuario principales**

1. Como persona que busca empleo, quiero subir mi CV y ver mi perfil extraído para corregir lo que la app leyó mal.
2. Como persona que busca empleo, quiero un puntaje con su desglose para saber qué tan preparado está mi CV.
3. Como persona que busca empleo, quiero hallazgos con la línea exacta del CV para saber qué cambiar y dónde.
4. Como persona que busca empleo, quiero aplicar mejoras y ver el nuevo puntaje para medir mi progreso.
5. Como persona que busca empleo, quiero ver vacantes de Panamá ordenadas por compatibilidad, con razones y brechas.
6. Como persona que busca empleo, quiero guardar vacantes en un tablero y mover cada postulación por estados.

## 3. Alcance y límites

El alcance es la versión mínima aprobada. Todo lo que no está en «Dentro» queda fuera de la entrega del 16 de diciembre, aunque esté en la visión completa.

**Dentro del alcance (obligatorio para el 16 de diciembre)**

| Módulo | Incluye |
| --- | --- |
| M1. Perfil | Subida de un CV en PDF, extracción de texto, perfil estructurado y editable |
| M2. Evaluación | Puntaje ATS orientativo por reglas, revisión adversarial con citas, plan de mejora, recalculo y historial de versiones del CV |
| M3. Radar | Crawler de una fuente de vacantes en Panamá, corrida bajo demanda, puntaje de compatibilidad y explicación del top 10 |
| M4. Tablero | Kanban de 4 columnas con tarjetas creadas desde el radar o a mano |
| Transversal | Servidor MCP, Docker Compose, CI, specs, AI Development Log |

**Fuera del alcance (visión completa, después del 16)**

- Adaptador de CV por vacante y generación del CV en inglés.
- Simulador de entrevistas en inglés.
- Lectura de correos, borradores de seguimiento, alertas y recordatorios.
- Portafolio público.
- Más de una fuente de vacantes, búsquedas programadas y LinkedIn.
- Autenticación multiusuario, roles y despliegue público.
- Postulación automática en nombre de la persona: **nunca**, ni en la visión completa.

**Límites del sistema**

| ID | Límite | Valor |
| --- | --- | --- |
| L1 | Formato de CV | Solo PDF con texto seleccionable; los PDF escaneados se rechazan con mensaje claro |
| L2 | Tamaño de archivo | Máximo 5 MB y 4 páginas |
| L3 | Idioma del CV | Español o inglés; la interfaz solo en español |
| L4 | Usuarios | Una cuenta local por instancia, sin registro |
| L5 | CV activos | Un CV activo con historial de versiones |
| L6 | Fuente de vacantes | Una sola, en Panamá (definida en D1, sección 8) |
| L7 | Vacantes por corrida | Máximo 50; se guardan solo las nuevas (deduplicación por URL) |
| L8 | Explicaciones con IA | Solo para las 10 vacantes con mayor puntaje |
| L9 | Presupuesto de IA | Máximo $5 USD en todo el desarrollo y la demo |
| L10 | Puntaje ATS | Orientativo; no representa a ningún ATS comercial |
| L11 | Despliegue | Local con Docker Compose; no hay dominio público |

## 4. Requisitos funcionales

Cada requisito tiene un ID, una prioridad y un criterio de aceptación verificable. **Must** es obligatorio para el 16; **Should** entra si el tiempo alcanza; **Could** solo con margen.

### 4.1 M1. Perfil

| ID | Requisito | Prioridad | Criterio de aceptación |
| --- | --- | --- | --- |
| RF-01 | Subir un CV en PDF | Must | Acepta PDF ≤ 5 MB y ≤ 4 páginas; rechaza otros formatos con mensaje en español |
| RF-02 | Extraer el texto del PDF | Must | Si el texto tiene menos de 100 palabras, marca el PDF como escaneado y lo rechaza |
| RF-03 | Estructurar el perfil con IA | Must | Devuelve JSON válido contra el esquema `Profile` (contacto, resumen, experiencia, educación, habilidades, idiomas) |
| RF-04 | Editar el perfil | Must | Cada campo es editable y se guarda con un clic; los cambios crean una nueva versión |
| RF-05 | Marcar campos dudosos | Should | Los campos que la IA marca con baja confianza aparecen resaltados para revisión |

### 4.2 M2. Evaluación

| ID | Requisito | Prioridad | Criterio de aceptación |
| --- | --- | --- | --- |
| RF-06 | Calcular el puntaje ATS orientativo | Must | Puntaje de 0 a 100 con el desglose de la tabla 4.5; el mismo CV siempre da el mismo puntaje |
| RF-07 | Mostrar la banda del puntaje | Must | Muestra Bajo, Medio, Bueno o Competitivo según la tabla 4.5 |
| RF-08 | Ejecutar la revisión adversarial | Must | Entre 3 y 12 hallazgos; cada uno con dimensión, severidad, cita, problema y sugerencia |
| RF-09 | Validar las citas | Must | Un hallazgo cuya cita no aparece en el texto del CV se descarta antes de mostrarse |
| RF-10 | Generar el plan de mejora | Must | Lista ordenada por severidad, con la categoría del puntaje que afecta cada acción |
| RF-11 | Aplicar una mejora | Must | La persona edita la línea citada o acepta la sugerencia; se crea una nueva versión |
| RF-12 | Recalcular el puntaje | Must | Tras guardar una versión, el puntaje se recalcula en menos de 2 s y se muestra la diferencia |
| RF-13 | Ver el historial de versiones | Should | Lista de versiones con fecha y puntaje |
| RF-14 | Copiar el CV mejorado | Should | Botón que copia el texto de la versión actual; no se genera PDF |

### 4.3 M3. Radar de vacantes

| ID | Requisito | Prioridad | Criterio de aceptación |
| --- | --- | --- | --- |
| RF-15 | Configurar la búsqueda | Must | Término de búsqueda (sugerido desde el perfil) y ubicación, por defecto Panamá |
| RF-16 | Ejecutar el crawler bajo demanda | Must | Trae hasta 50 vacantes de la fuente definida en D1 y guarda solo las nuevas |
| RF-17 | Calcular la compatibilidad | Must | Puntaje de 0 a 100 por vacante según la tabla 4.6 |
| RF-18 | Explicar el top 10 | Must | Para las 10 mejores: 3 coincidencias y hasta 3 brechas, cada una ligada a una habilidad del perfil o de la vacante |
| RF-19 | Pegar una vacante a mano | Should | Una descripción pegada se procesa igual que una del crawler |
| RF-20 | Filtrar y ordenar | Should | Por puntaje, fecha y modalidad |

### 4.4 M4. Tablero Kanban

| ID | Requisito | Prioridad | Criterio de aceptación |
| --- | --- | --- | --- |
| RF-21 | Guardar una vacante en el tablero | Must | Desde el radar se crea una tarjeta en «Por aplicar» |
| RF-22 | Crear una tarjeta a mano | Must | Campos: empresa, puesto, enlace, fecha y notas |
| RF-23 | Mover tarjetas entre columnas | Must | Columnas: Por aplicar, Aplicada, Entrevista, Descartada; el cambio guarda la fecha |
| RF-24 | Ver el detalle de una tarjeta | Must | Muestra vacante, puntaje de compatibilidad, notas e historial de estados |
| RF-25 | Arrastrar y soltar | Could | Con dnd-kit; los botones siguen disponibles |

### 4.5 Reglas del puntaje ATS orientativo

El puntaje suma ocho categorías con reglas deterministas en código. Los pesos y las bandas son benchmarks del proyecto, calibrados con los 10 CV de prueba.

| Categoría | Peso | Regla |
| --- | --- | --- |
| Legibilidad | 15 | Texto extraíble ≥ 300 palabras y < 2 % de caracteres no reconocidos |
| Secciones estándar | 20 | 4 puntos por cada sección: contacto, resumen, experiencia, educación, habilidades |
| Contacto | 10 | 2.5 puntos cada uno: correo válido, teléfono, ubicación, LinkedIn o GitHub |
| Logros cuantificados | 20 | Proporcional al % de viñetas de experiencia con un número; 50 % o más da 20 |
| Verbos de acción | 10 | Proporcional al % de viñetas que inician con un verbo de la lista del proyecto; 70 % o más da 10 |
| Fechas | 10 | Cada experiencia y estudio tiene fecha de inicio y fin (o «Actual») en orden cronológico inverso |
| Habilidades | 10 | 8 o más habilidades listadas da 10; proporcional por debajo |
| Longitud | 5 | Entre 300 y 900 palabras y máximo 2 páginas |

**Bandas:** 0–49 Bajo · 50–69 Medio · 70–84 Bueno · 85–100 Competitivo.

### 4.6 Reglas de compatibilidad con una vacante

| Componente | Peso | Regla |
| --- | --- | --- |
| Cobertura de habilidades | 60 | % de habilidades requeridas por la vacante que están en el perfil (coincidencia normalizada y con sinónimos de una lista) |
| Similitud de texto | 20 | Similitud coseno TF-IDF entre la vacante y el texto del CV |
| Ubicación | 10 | 10 si es Panamá o remoto; 0 en otro caso |
| Experiencia | 10 | 10 si los años del perfil cumplen los requeridos; proporcional si no |

Las habilidades requeridas de la vacante las extrae la IA una sola vez por vacante y se guardan.

### 4.7 Reglas de negocio

| ID | Regla |
| --- | --- |
| BR-01 | La IA nunca agrega experiencia, títulos ni habilidades que no estén en el CV; solo sugiere reformulaciones de texto existente |
| BR-02 | Ningún cambio al CV se guarda sin una acción explícita de la persona |
| BR-03 | El puntaje ATS siempre se muestra con la etiqueta «orientativo» |
| BR-04 | Toda salida de la IA se valida con Zod; si falla, se reintenta una vez y luego se muestra un error sin guardar nada |
| BR-05 | El puntaje ATS y el de compatibilidad son deterministas; la IA solo explica |
| BR-06 | Rumbo no postula ni contacta empresas en nombre de la persona |
| BR-07 | Una vacante se identifica por su URL; si ya existe, se actualiza en vez de duplicarse |
| BR-08 | El crawler respeta un máximo de una corrida por minuto y 50 vacantes por corrida |

## 5. Requisitos no funcionales

| ID | Categoría | Requisito | Cómo se verifica |
| --- | --- | --- | --- |
| RNF-01 | Despliegue | `docker compose up` levanta db, api, web, crawler y mcp desde cero en menos de 3 min | Prueba manual en una máquina limpia y en CI |
| RNF-02 | Rendimiento | Puntaje ATS y de compatibilidad en < 2 s; extracción y revisión adversarial en < 30 s | Medición en los 10 CV de prueba |
| RNF-03 | Rendimiento | Una corrida del crawler en < 60 s | Log de duración por corrida |
| RNF-04 | Costo | Haiku 5.5 por defecto; costo registrado por llamada; total ≤ $5 USD | Tabla `ai_call` y reporte de costo |
| RNF-05 | Fiabilidad | Si la IA no responde, el puntaje ATS, la compatibilidad y el tablero siguen funcionando | Prueba con la clave de API inválida |
| RNF-06 | Seguridad | La clave de Anthropic solo existe en el servidor y en `.env`, que no se sube al repositorio | Revisión de código y escaneo de secretos en CI |
| RNF-07 | Privacidad | Los CV se guardan en un volumen privado; su contenido nunca aparece en logs | Revisión de logs en la demo |
| RNF-08 | Privacidad | Botón para borrar todos los datos de la persona | Prueba E2E |
| RNF-09 | Seguridad | Validación con Zod en cada endpoint; tamaño de cuerpo limitado; contenedores sin usuario root | Pruebas de API y revisión de Dockerfiles |
| RNF-10 | Calidad | Cobertura ≥ 70 % en el paquete de reglas (`scoring`) | Reporte de `bun test --coverage` |
| RNF-11 | Calidad | CI en verde (lint, tipos, pruebas, evals, build) para integrar a `main` | Protección de rama en GitHub |
| RNF-12 | Usabilidad | Interfaz en español, responsiva desde 360 px, contraste WCAG AA y navegación por teclado | Revisión con Lighthouse y axe |
| RNF-13 | Mantenibilidad | TypeScript estricto; esquemas compartidos entre web y api | Configuración de `tsconfig` y paquete `shared` |
| RNF-14 | Observabilidad | Logs estructurados en JSON con id de petición | Revisión de logs |

### 5.1 Estrategia de pruebas

| Nivel | Herramienta | Qué cubre |
| --- | --- | --- |
| Unitarias | `bun test` | Reglas del puntaje ATS, compatibilidad, validación de citas, deduplicación |
| Unitarias | pytest | Normalización de vacantes en el crawler |
| Integración | `bun test` con PostgreSQL de prueba | Endpoints de la API y herramientas del servidor MCP |
| E2E | Playwright | Flujo completo: subir CV, evaluar, aplicar mejora, buscar vacantes, mover tarjeta |
| Evals de IA | Script propio en `evals/` | 10 CV con valores esperados: precisión de extracción y validez de citas |

Las pruebas que dependen de la IA usan respuestas grabadas (fixtures) en CI. Las evals contra el modelo real se corren a mano antes de integrar un cambio de prompt.

## 6. Arquitectura, modelo de datos y API

### 6.1 Componentes

Cinco servicios en Docker Compose. La web solo habla con la API; la API orquesta a los agentes y accede a datos y al crawler a través del servidor MCP.

| Servicio | Tecnología | Responsabilidad | Se comunica con |
| --- | --- | --- | --- |
| web | React, Vite, TanStack Query, servido por Nginx | Interfaz: perfil, evaluación, radar, tablero | api (HTTP/JSON) |
| api | Bun, Hono, Drizzle, Zod, SDK de Anthropic, cliente MCP | Endpoints REST, orquestación de agentes, reglas de puntaje | db, mcp, API de Anthropic |
| mcp | Bun, SDK oficial de MCP en TypeScript, transporte HTTP | Expone las herramientas que usan los agentes | db, crawler |
| crawler | Python 3.12, uv, JobSpy (o la fuente de D1), FastAPI | Buscar y normalizar vacantes de Panamá | Fuente externa, db |
| db | PostgreSQL 17 | Persistencia | — |

**Por qué este stack:** Bun y Hono dan una API rápida, tipada y con poca configuración. TypeScript en web, api y mcp permite compartir los esquemas Zod. El crawler queda en Python porque ahí están las bibliotecas de scraping de empleo más maduras, y aislarlo en un contenedor evita mezclar lenguajes en un mismo servicio.

### 6.2 Agentes en tiempo de ejecución

La API sigue un flujo de pasos fijos, no un agente autónomo. Cada agente tiene un prompt versionado en `apps/api/prompts/`, un esquema de salida y un conjunto acotado de herramientas MCP.

| Agente | Modelo | Entrada | Herramientas MCP | Salida validada |
| --- | --- | --- | --- | --- |
| Extractor | Haiku 5.5 | Texto del CV | `get_cv_text`, `save_profile` | `Profile` |
| Revisor adversarial | Haiku 5.5 (Sonnet 5.5 si las evals no pasan) | Texto del CV, rúbrica, puntaje ATS | `get_cv_text`, `get_ats_score`, `save_findings` | `Finding[]` (3 a 12) |
| Analista de vacantes | Haiku 5.5 | Descripción de la vacante | `get_job`, `save_job_skills` | `JobSkills` |
| Explicador de compatibilidad | Haiku 5.5 | Perfil, vacante, desglose del puntaje | `get_profile`, `get_job`, `get_match` | `MatchExplanation` |

La API actúa como cliente MCP: lista las herramientas del servidor `mcp`, se las pasa a Claude como herramientas y ejecuta cada llamada a través de MCP. Así se cumple el requisito de integrar la IA generativa mediante MCP.

### 6.3 Herramientas del servidor MCP

| Herramienta | Descripción | Lectura o escritura |
| --- | --- | --- |
| `get_cv_text` | Texto de una versión del CV | Lectura |
| `get_profile` | Perfil estructurado de una versión | Lectura |
| `save_profile` | Guarda el perfil extraído | Escritura |
| `get_ats_score` | Puntaje y desglose por reglas | Lectura |
| `save_findings` | Guarda hallazgos ya validados | Escritura |
| `search_jobs` | Ejecuta el crawler con término y ubicación | Escritura |
| `get_job` | Detalle de una vacante | Lectura |
| `save_job_skills` | Guarda las habilidades requeridas de una vacante | Escritura |
| `get_match` | Puntaje de compatibilidad y desglose | Lectura |

El mismo servidor MCP se puede conectar a Claude Code durante el desarrollo para probar las herramientas.

### 6.4 Estructura del repositorio

```text
rumbo/
├─ apps/
│  ├─ web/            # React + Vite
│  ├─ api/            # Bun + Hono
│  └─ mcp/            # servidor MCP
├─ services/
│  └─ crawler/        # Python + uv
├─ packages/
│  ├─ shared/         # esquemas Zod y tipos
│  └─ scoring/        # reglas ATS y de compatibilidad
├─ evals/             # 10 CV de prueba y valores esperados
├─ specs/             # outcome, architecture, business-rules, api,
│                     # acceptance-criteria, data-model, ai-log
├─ .claude/skills/    # skills del proyecto
├─ .github/           # workflows, plantillas de issue y PR
├─ AGENTS.md
├─ CLAUDE.md
├─ CHANGELOG.md
├─ docker-compose.yml
└─ README.md
```

El repositorio usa workspaces de Bun; no hace falta Turborepo para este tamaño.

### 6.5 Modelo de datos

| Tabla | Campos principales | Relaciones |
| --- | --- | --- |
| `cv_document` | id, filename, storage\_path, uploaded\_at | 1 a N con `cv_version` |
| `cv_version` | id, cv\_id, number, text, profile\_json, source (upload, edit), created\_at | N a 1 con `cv_document` |
| `ats_evaluation` | id, cv\_version\_id, score, band, breakdown\_json, created\_at | 1 a N con `finding` |
| `finding` | id, evaluation\_id, dimension, severity, quote, problem, suggestion, status (abierto, aplicado, descartado) | N a 1 con `ats_evaluation` |
| `job` | id, url (única), title, company, location, modality, description, required\_skills\_json, source, posted\_at, fetched\_at | 1 a N con `job_match` |
| `job_match` | id, job\_id, cv\_version\_id, score, breakdown\_json, explanation\_json | N a 1 con `job` y `cv_version` |
| `application` | id, job\_id (opcional), company, title, url, status, notes, created\_at, updated\_at | 1 a N con `application_event` |
| `application_event` | id, application\_id, from\_status, to\_status, at | N a 1 con `application` |
| `crawl_run` | id, query, location, started\_at, finished\_at, found, inserted, error | — |
| `ai_call` | id, agent, model, input\_tokens, output\_tokens, cost\_usd, latency\_ms, ok, created\_at | — |

Las migraciones se generan con Drizzle Kit y se aplican al iniciar el servicio `api`.

### 6.6 API REST

Base: `/api/v1`. Todas las respuestas son JSON; los errores tienen la forma `{ "error": { "code": "...", "message": "..." } }`.

| Método | Ruta | Descripción | Requisitos |
| --- | --- | --- | --- |
| GET | `/health` | Estado de api, db y mcp | RNF-01 |
| POST | `/cv` | Sube el PDF (multipart), extrae texto y perfil | RF-01 a RF-03 |
| GET | `/cv/current` | Versión actual con perfil | RF-04 |
| PATCH | `/cv/current/profile` | Edita el perfil; crea versión | RF-04 |
| PUT | `/cv/current/text` | Guarda texto mejorado; crea versión | RF-11 |
| GET | `/cv/versions` | Historial con puntajes | RF-13 |
| POST | `/cv/versions/:id/evaluate` | Puntaje ATS y revisión adversarial | RF-06 a RF-10 |
| GET | `/evaluations/:id` | Evaluación con hallazgos y plan | RF-10 |
| PATCH | `/findings/:id` | Cambia el estado de un hallazgo | RF-11 |
| POST | `/crawl` | Corre el crawler (`query`, `location`) | RF-15, RF-16 |
| GET | `/jobs` | Vacantes con puntaje (`sort`, `limit`, `modality`) | RF-17, RF-20 |
| POST | `/jobs/manual` | Registra una vacante pegada | RF-19 |
| POST | `/jobs/:id/explain` | Explicación de compatibilidad | RF-18 |
| GET | `/applications` | Tarjetas agrupadas por estado | RF-23 |
| POST | `/applications` | Crea tarjeta (desde vacante o a mano) | RF-21, RF-22 |
| PATCH | `/applications/:id` | Cambia estado o notas; registra evento | RF-23, RF-24 |
| DELETE | `/me/data` | Borra todos los datos | RNF-08 |

El contrato completo se publica en `specs/api.md` y como OpenAPI generado desde los esquemas Zod.

## 7. Plan de trabajo, proceso multiagente y entregables

### 7.1 Cronograma

Cada fase corresponde a una etapa del ciclo sugerido en la guía y cierra con un criterio verificable.

| Fechas | Etapa del ciclo | Entregables | Criterio de salida |
| --- | --- | --- | --- |
| 28 y 29 nov | Requerimientos, backlog, arquitectura | Este PRD, `specs/` inicial, issues por requisito, repo y Compose base; prueba de la fuente de vacantes (D1) | `docker compose up` levanta todo; D1 decidida |
| 29 y 30 nov | UX/UI | Pantallas en Claude Design (prompt en la sección 8) | Cuatro pantallas aprobadas |
| 30 nov al 3 dic | Desarrollo M1 | RF-01 a RF-05 | Evals de extracción ≥ 90 % |
| 4 al 7 dic | Desarrollo M2 | RF-06 a RF-14; servidor MCP con sus herramientas | 100 % de citas válidas; +15 puntos promedio |
| 8 al 10 dic | Desarrollo M3 | RF-15 a RF-20 | ≥ 20 vacantes reales; top 10 explicado |
| 11 y 12 dic | Desarrollo M4 | RF-21 a RF-25 | E2E del flujo completo en verde |
| 13 dic | Code review, testing, deployment | Congelar código; Compose de producción; diagrama final; README y CHANGELOG | CI en verde en `main` con tag `v1.0.0` |
| 14 y 15 dic | Feedback y mejoras | Prueba con 2 o 3 usuarios; ajustes menores; 5 láminas; video de respaldo | Tres ensayos de 4 min sin errores |
| 16 dic | Entrega | Subir a Teams antes de las 5:30 p. m.; presentar a las 6:30 p. m. | Entregado a tiempo |

**Regla de recorte:** si una fase termina con su criterio sin cumplir, se recortan sus requisitos Should y Could antes de iniciar la siguiente. Los Must de M4 no se recortan.

### 7.2 Agentes de desarrollo

Uriel es el director del proyecto: define el alcance, aprueba cada PR y hace el merge. Los agentes trabajan con instrucciones compartidas en `AGENTS.md` (leído por OpenCode, Codex y Claude Code) y en las skills del proyecto.

| Agente | Herramienta | Rol | Entrada | Salida |
| --- | --- | --- | --- | --- |
| Producto | Claude (chat y Docs) | Requerimientos, PRD y backlog | Propuesta aprobada, guía del curso | PRD, `specs/outcome.md`, `specs/acceptance-criteria.md`, issues |
| UX/UI | Claude Design | Diseño de pantallas y componentes | PRD, sección 8 | Pantallas y guía visual |
| Arquitecto | Claude Code en modo plan | Arquitectura, modelo de datos, contrato de API | PRD | `specs/architecture.md`, `specs/data-model.md`, `specs/api.md` |
| Desarrollador | Claude Code u OpenCode | Implementar un issue por rama | Issue, specs | Código, pruebas y PR |
| Revisor | Claude Code (skill de code review) en una sesión aparte | Revisar cada PR contra specs y reglas de negocio | Diff del PR | Comentarios y veredicto |
| QA | Claude Code | Pruebas, evals y E2E | Criterios de aceptación | Pruebas, reporte de evals |
| DevOps y documentación | Claude Code | Dockerfiles, CI, README, CHANGELOG | Repo | Infraestructura y docs |

El Revisor nunca revisa código escrito en su misma sesión. Ningún agente hace merge.

**Skills del proyecto** (`.claude/skills/`):

- `rumbo-specs`: cómo leer y actualizar `specs/` y mantener la trazabilidad RF → issue → PR.
- `rumbo-scoring`: reglas de las tablas 4.5 y 4.6 y cómo probarlas.
- `rumbo-git`: convención de ramas, commits y trailers de autoría.
- `rumbo-ai-log`: formato de las entradas del AI Development Log.

### 7.3 Convenciones de Git

| Elemento | Convención |
| --- | --- |
| Ramas | `main` protegida; `feat/<issue>-<slug>`, `fix/...`, `chore/...`, `docs/...` |
| Commits | Conventional Commits: `feat(api): ...`, `test(scoring): ...` |
| Autoría de agente | Trailer `Co-Authored-By:` del agente y trailer `Agent: <rol>` |
| Autoría humana | Sin trailer de agente |
| Issues | Uno por requisito o tarea; etiquetas de módulo (M1 a M4), prioridad y `by:human` o `by:agent` |
| PRs | Plantilla con requisitos cubiertos, pruebas, entrada del AI log y etiqueta de autoría; CI en verde y aprobación humana para merge |
| Versiones | Tags `v0.1.0` por módulo y `v1.0.0` el 13 de diciembre; `CHANGELOG.md` actualizado en cada tag |

### 7.4 Specs y AI Development Log

| Archivo | Contenido |
| --- | --- |
| `specs/outcome.md` | Problema, objetivos y métricas (sección 2) |
| `specs/architecture.md` | Diagrama original y final, decisiones y cambios |
| `specs/business-rules.md` | Reglas BR-01 a BR-08 y tablas 4.5 y 4.6 |
| `specs/api.md` | Contrato de la API y enlace al OpenAPI |
| `specs/acceptance-criteria.md` | Criterios por requisito, enlazados a sus pruebas |
| `specs/data-model.md` | Tablas, relaciones y diagrama entidad-relación |
| `specs/ai-log.md` | AI Development Log |

Cada entrada del AI Development Log registra: fecha, agente, modelo, issue o PR, tarea, resumen del prompt, resultado, correcciones humanas y lecciones. Al cierre se añade un resumen: número de PRs por autoría, costo de IA y principales errores de los agentes.

### 7.5 Presentación (máximo 4 minutos, 5 láminas)

| Lámina | Contenido | Tiempo |
| --- | --- | --- |
| 1 | Problema y solución en una frase | 20 s |
| 2 | Arquitectura de alto nivel original y final | 30 s |
| 3 | Proceso multiagente y AI Development Log | 30 s |
| 4 | Cuatro entregables: specs, pruebas y CI, commits y PRs, modelo de datos | 30 s |
| 5 | Demo: subir CV, puntaje, mejora y recalculo, radar y tablero | 2 min |

Se lleva un video de la demo como respaldo y un CV de demo ya cargado.

### 7.6 Definición de terminado

El proyecto está terminado cuando: todos los requisitos Must pasan su criterio de aceptación; los objetivos O1 a O6 tienen su medición documentada; `docker compose up` funciona en una máquina limpia; y todos los elementos de la sección «Entregar» de la guía están en el repositorio.

## 8. Riesgos, decisiones abiertas y prompt para Claude Design

### 8.1 Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| La fuente de vacantes no devuelve resultados de Panamá o bloquea consultas | Media | Alto | Validarla el 28 y 29 de noviembre (D1); fuente alternativa lista; conjunto de vacantes guardado para la demo |
| La extracción o la revisión adversarial no pasan las evals | Media | Alto | Iterar prompts con las evals; subir a Sonnet 5.5 solo para el Revisor; plan B: plan de mejora determinista desde el puntaje |
| El alcance crece | Alta | Alto | Solo los Must son obligatorios; regla de recorte de la sección 7.1 |
| La integración MCP consume más tiempo del previsto | Media | Medio | Empezar el servidor MCP con 2 herramientas en M2 y añadir el resto por módulo |
| Falla la demo en vivo | Baja | Alto | Video de respaldo y datos precargados |
| Preguntas del tribunal sin respuesta clara | Media | Alto | Cada decisión justificada en `specs/architecture.md`; ensayo de preguntas el 15 de diciembre |

### 8.2 Decisiones abiertas

| ID | Decisión | Opciones | Fecha límite | Criterio |
| --- | --- | --- | --- | --- |
| D1 | Fuente de vacantes | JobSpy con un portal que cubra Panamá, u otro repositorio de código abierto o portal local | 29 nov | ≥ 20 vacantes reales de Panamá en una corrida y términos de uso que permitan el acceso |
| D2 | Integrantes del proyecto | Individual o en pareja | 28 nov | Define la portada de la entrega y el reparto de issues |
| D3 | Modelo del Revisor adversarial | Haiku 5.5 o Sonnet 5.5 | 7 dic | Resultado de las evals de M2 |
| D4 | Listas de verbos de acción y sinónimos de habilidades | Lista propia o una lista pública con licencia abierta | 4 dic | Cobertura en los 10 CV de prueba |

### 8.3 Prompt para Claude Design

Copia el texto completo en Claude Design.

```markdown
Diseña la interfaz web de "Rumbo", un copiloto de postulación de empleo para personas en Panamá. Toda la interfaz va en español.

Objetivo del producto: la persona sube su CV en PDF, recibe un puntaje ATS orientativo y una revisión adversarial que cita líneas exactas de su CV, aplica mejoras y ve el puntaje recalculado. Después busca vacantes en Panamá ordenadas por compatibilidad y les da seguimiento en un tablero Kanban.

Tono visual: profesional, sobrio y confiable, como una herramienta de productividad. Nada de estilo gamer ni ilustraciones infantiles. Un color de acento, neutros para el resto. Tipografía sans serif legible. Modo claro y modo oscuro. Contraste WCAG AA, foco visible y navegación por teclado. Responsivo desde 360 px de ancho.

Estructura: barra lateral en escritorio (Perfil, Evaluación, Radar, Tablero, Ajustes) y barra inferior en móvil. Encabezado con el nombre del CV activo y su puntaje actual.

Pantallas:

1. Inicio y carga del CV
   - Zona para arrastrar o elegir un PDF (máximo 5 MB, 4 páginas).
   - Estados: vacío, cargando ("Leyendo tu CV"), error ("Este PDF parece escaneado; sube uno con texto seleccionable"), éxito.

2. Perfil
   - Secciones editables: contacto, resumen, experiencia (lista de puestos con viñetas), educación, habilidades (chips), idiomas.
   - Campos dudosos resaltados con un aviso "Revisa este dato".
   - Botón "Guardar versión" e indicador de versión (v1, v2...).

3. Evaluación (pantalla principal)
   - Puntaje de 0 a 100 grande, con la banda (Bajo 0–49, Medio 50–69, Bueno 70–84, Competitivo 85–100) y la etiqueta "Puntaje orientativo" siempre visible.
   - Desglose en 8 categorías con barra de progreso y puntos obtenidos sobre su peso: Legibilidad 15, Secciones estándar 20, Contacto 10, Logros cuantificados 20, Verbos de acción 10, Fechas 10, Habilidades 10, Longitud 5.
   - Lista de hallazgos de la revisión adversarial: dimensión (Claridad, Evidencia, Coherencia, Enfoque), severidad (alta, media, baja), la cita exacta del CV en un bloque destacado, el problema y la sugerencia. Acciones: "Aplicar", "Editar" y "Descartar".
   - Al aplicar: editor de la línea con vista antes/después, botón "Guardar y recalcular", y una animación sobria del cambio de puntaje (por ejemplo "+6 puntos").
   - Plan de mejora: lista ordenada por severidad con la categoría que mejora cada acción.
   - Historial: pequeña línea de tiempo de versiones con su puntaje.
   - Estados: evaluando (con pasos visibles), error de IA ("El puntaje sigue disponible; la revisión no pudo completarse").

4. Radar de vacantes
   - Barra de búsqueda con término sugerido desde el perfil y ubicación "Panamá", botón "Buscar vacantes".
   - Lista de tarjetas: puesto, empresa, ubicación, modalidad, fecha, fuente y puntaje de compatibilidad (0–100).
   - Panel de detalle: desglose (Habilidades 60, Similitud 20, Ubicación 10, Experiencia 10), 3 coincidencias y hasta 3 brechas, descripción completa, enlace a la fuente y botón "Guardar en el tablero".
   - Filtros por puntaje, fecha y modalidad. Opción "Pegar una vacante".
   - Estados: buscando, sin resultados, error de la fuente.

5. Tablero Kanban
   - Cuatro columnas: Por aplicar, Aplicada, Entrevista, Descartada, con contador.
   - Tarjeta: empresa, puesto, puntaje de compatibilidad, fecha del último cambio.
   - Botones para mover a la columna siguiente o anterior (arrastrar y soltar es opcional).
   - Panel de detalle: notas editables, enlace, historial de estados con fechas.
   - Botón "Nueva postulación" para crear una tarjeta a mano.

6. Ajustes
   - Estado de los servicios (IA, base de datos, crawler).
   - Costo de IA acumulado.
   - Botón "Borrar todos mis datos" con confirmación.

Reglas que la interfaz debe reflejar:
- Ningún cambio al CV se guarda sin una acción explícita.
- La app no postula por la persona; ningún botón dice "Postular" de forma automática.
- El puntaje siempre lleva la etiqueta "orientativo".

Entrega: las 6 pantallas en escritorio y las pantallas 3 y 5 también en móvil, con estados vacío, cargando y error. Usa componentes compatibles con React y Tailwind, con un sistema de tokens (colores, espaciado, radios, tipografía) definido al inicio. Usa datos de ejemplo realistas de un desarrollador junior en Panamá, con nombres y empresas ficticios.
```

## Anexo F-01: Autenticación con Clerk y aislamiento multiusuario (2026-12-15)

Rumbo incorpora Clerk como servicio externo de identidad detrás del flag `AUTH_ENABLED` / `VITE_AUTH_ENABLED`: `@clerk/react` en la web y `@clerk/backend` (`verifyToken`) en la API. Con los flags en `false`, se mantiene el usuario local (`LOCAL_USER_ID=local`) y el comportamiento previo. El aislamiento multiusuario usa la tabla `user_profile` y la columna `user_id` en las tablas de usuario, manteniendo `job` compartido, y firma la identidad hacia `apps/mcp` con HMAC `X-Rumbo-User` (`MCP_INTERNAL_SECRET`) sin exponer `userId` en los esquemas de herramientas MCP. Detalle en el anexo homónimo de `specs/architecture.md`.
