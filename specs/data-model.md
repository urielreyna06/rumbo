# Rumbo: modelo de datos

Fuente: PRD §6.5. Motor: PostgreSQL 17. Esquema definido con Drizzle ORM en `apps/api`; las migraciones se generan con Drizzle Kit y se aplican al iniciar el servicio `api`.

## 1. Convenciones

- Claves primarias `id` de tipo `uuid` con `DEFAULT gen_random_uuid()`.
- Fechas en `timestamptz` (UTC); la web las muestra en la zona `America/Panama`.
- Campos JSON en `jsonb`, validados con los esquemas Zod de `packages/shared` antes de escribir (BR-04).
- Los valores enumerados se guardan como `text` con restricción `CHECK`; los mismos valores existen como `z.enum` en `packages/shared`.
- Borrado: las FK hijas usan `ON DELETE CASCADE` salvo donde se indica. `DELETE /me/data` vacía todas las tablas (RNF-08).
- El contenido del CV (`cv_version.text`, `profile_json`) nunca se escribe en logs (RNF-07).

## 2. Diagrama entidad-relación

```mermaid
erDiagram
  cv_document ||--o{ cv_version : "tiene"
  cv_version ||--o{ ats_evaluation : "se evalúa en"
  ats_evaluation ||--o{ finding : "contiene"
  job ||--o{ job_match : "se compara en"
  cv_version ||--o{ job_match : "se compara en"
  job |o--o{ application : "origina"
  application ||--o{ application_event : "registra"

  cv_document {
    uuid id PK
    text filename
    text storage_path
    timestamptz uploaded_at
  }
  cv_version {
    uuid id PK
    uuid cv_id FK
    int number
    text text
    jsonb profile_json
    text source
    timestamptz created_at
  }
  ats_evaluation {
    uuid id PK
    uuid cv_version_id FK
    int score
    text band
    jsonb breakdown_json
    timestamptz created_at
  }
  finding {
    uuid id PK
    uuid evaluation_id FK
    text dimension
    text severity
    text quote
    text problem
    text suggestion
    text status
  }
  job {
    uuid id PK
    text url UK
    text title
    text company
    text location
    text modality
    text description
    jsonb required_skills_json
    text source
    timestamptz posted_at
    timestamptz fetched_at
  }
  job_match {
    uuid id PK
    uuid job_id FK
    uuid cv_version_id FK
    int score
    jsonb breakdown_json
    jsonb explanation_json
  }
  application {
    uuid id PK
    uuid job_id FK "opcional"
    text company
    text title
    text url
    text status
    text notes
    timestamptz created_at
    timestamptz updated_at
  }
  application_event {
    uuid id PK
    uuid application_id FK
    text from_status
    text to_status
    timestamptz at
  }
  crawl_run {
    uuid id PK
    text query
    text location
    timestamptz started_at
    timestamptz finished_at
    int found
    int inserted
    text error
  }
  ai_call {
    uuid id PK
    text agent
    text model
    int input_tokens
    int output_tokens
    numeric cost_usd
    int latency_ms
    boolean ok
    timestamptz created_at
  }
```

## 3. Tablas

### 3.1 `cv_document`

Un archivo PDF subido. L5: un solo CV activo por instancia (el más reciente).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `filename` | `text` | No | Nombre original, p. ej. `CV_Daniela_Rios_2026.pdf` |
| `storage_path` | `text` | No | Ruta en el volumen privado (RNF-07) |
| `uploaded_at` | `timestamptz` | No | `DEFAULT now()` |

### 3.2 `cv_version`

Cada versión del CV. Se crea al subir (`upload`) y en cada edición guardada (`edit`) (RF-04, RF-11, BR-02).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `cv_id` | `uuid` | No | FK → `cv_document.id` `ON DELETE CASCADE` |
| `number` | `integer` | No | 1, 2, 3…; `UNIQUE (cv_id, number)` |
| `text` | `text` | No | Texto completo de la versión |
| `profile_json` | `jsonb` | Sí | Esquema `Profile`; nulo si la extracción con IA falló |
| `source` | `text` | No | `CHECK (source IN ('upload','edit'))` |
| `created_at` | `timestamptz` | No | `DEFAULT now()` |

### 3.3 `ats_evaluation`

Resultado del puntaje ATS orientativo de una versión (RF-06, RF-07).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `cv_version_id` | `uuid` | No | FK → `cv_version.id` `ON DELETE CASCADE` |
| `score` | `integer` | No | `CHECK (score BETWEEN 0 AND 100)` |
| `band` | `text` | No | `CHECK (band IN ('bajo','medio','bueno','competitivo'))` |
| `breakdown_json` | `jsonb` | No | `{ readability, sections, contact, quantified, action_verbs, dates, skills, length }`, cada uno `{ points, weight }` |
| `created_at` | `timestamptz` | No | `DEFAULT now()` |

### 3.4 `finding`

Hallazgo de la revisión adversarial, ya validado (cita presente en el texto, RF-09).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `evaluation_id` | `uuid` | No | FK → `ats_evaluation.id` `ON DELETE CASCADE` |
| `dimension` | `text` | No | `CHECK (dimension IN ('claridad','evidencia','coherencia','enfoque'))` |
| `severity` | `text` | No | `CHECK (severity IN ('alta','media','baja'))` |
| `quote` | `text` | No | Cita textual del CV |
| `problem` | `text` | No | |
| `suggestion` | `text` | No | Puede contener `[corchetes]` (UI-4) |
| `status` | `text` | No | `CHECK (status IN ('abierto','aplicado','descartado'))`, `DEFAULT 'abierto'` |

El plan de mejora (RF-10) no es una tabla: la API lo deriva de los hallazgos ordenados por severidad y les asigna la categoría del puntaje que afectan. Ver `specs/api.md`.

### 3.5 `job`

Vacante normalizada. **BR-07:** la URL es única; una vacante repetida se actualiza.

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `url` | `text` | No | **`UNIQUE`** (`job_url_key`); upsert con `ON CONFLICT (url) DO UPDATE` |
| `title` | `text` | No | |
| `company` | `text` | No | |
| `location` | `text` | Sí | |
| `modality` | `text` | Sí | `CHECK (modality IN ('presencial','hibrido','remoto'))` |
| `description` | `text` | No | |
| `required_skills_json` | `jsonb` | Sí | Esquema `JobSkills`; se extrae una sola vez por vacante |
| `source` | `text` | No | Fuente (D1) o `manual` (RF-19) |
| `posted_at` | `timestamptz` | Sí | |
| `fetched_at` | `timestamptz` | No | `DEFAULT now()`; se actualiza en cada upsert |

Para vacantes pegadas a mano sin URL, la API genera `manual:<sha256 de la descripción>` como URL, así la deduplicación sigue funcionando.

### 3.6 `job_match`

Compatibilidad entre una vacante y una versión del CV (RF-17, RF-18).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `job_id` | `uuid` | No | FK → `job.id` `ON DELETE CASCADE` |
| `cv_version_id` | `uuid` | No | FK → `cv_version.id` `ON DELETE CASCADE` |
| `score` | `integer` | No | `CHECK (score BETWEEN 0 AND 100)` |
| `breakdown_json` | `jsonb` | No | `{ skills, similarity, location, experience }`, cada uno `{ points, weight }` |
| `explanation_json` | `jsonb` | Sí | Esquema `MatchExplanation`; solo top 10 (L8) |

`UNIQUE (job_id, cv_version_id)`.

### 3.7 `application`

Tarjeta del tablero Kanban (RF-21 a RF-24).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `job_id` | `uuid` | Sí | FK → `job.id` `ON DELETE SET NULL` (tarjeta creada a mano: nulo) |
| `company` | `text` | No | |
| `title` | `text` | No | |
| `url` | `text` | Sí | |
| `status` | `text` | No | `CHECK (status IN ('por_aplicar','aplicada','entrevista','descartada'))`, `DEFAULT 'por_aplicar'` |
| `notes` | `text` | Sí | |
| `created_at` | `timestamptz` | No | `DEFAULT now()` |
| `updated_at` | `timestamptz` | No | `DEFAULT now()`; se actualiza en cada cambio |

### 3.8 `application_event`

Historial de estados de una tarjeta (RF-23, RF-24).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `application_id` | `uuid` | No | FK → `application.id` `ON DELETE CASCADE` |
| `from_status` | `text` | Sí | Nulo en la creación |
| `to_status` | `text` | No | Mismos valores que `application.status` |
| `at` | `timestamptz` | No | `DEFAULT now()` |

### 3.9 `crawl_run`

Registro de cada corrida del crawler (RF-16, RNF-03, BR-08).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `query` | `text` | No | |
| `location` | `text` | No | Por defecto `Panamá` |
| `started_at` | `timestamptz` | No | Se usa para el límite de una corrida por minuto |
| `finished_at` | `timestamptz` | Sí | Nulo mientras corre |
| `found` | `integer` | Sí | `CHECK (found <= 50)` |
| `inserted` | `integer` | Sí | Solo las nuevas |
| `error` | `text` | Sí | Mensaje si falló la fuente |

### 3.10 `ai_call`

Una fila por llamada al modelo (RNF-04, presupuesto L9).

| Columna | Tipo | Nulo | Restricciones / notas |
| --- | --- | --- | --- |
| `id` | `uuid` | No | PK |
| `agent` | `text` | No | `CHECK (agent IN ('extractor','reviewer','job_analyst','match_explainer'))` |
| `model` | `text` | No | p. ej. `claude-haiku-5-5` |
| `input_tokens` | `integer` | No | |
| `output_tokens` | `integer` | No | |
| `cost_usd` | `numeric(10,6)` | No | |
| `latency_ms` | `integer` | No | |
| `ok` | `boolean` | No | `false` si la llamada o la validación Zod falló |
| `created_at` | `timestamptz` | No | `DEFAULT now()` |

No guarda prompts ni respuestas (RNF-07).

## 4. Índices

| Tabla | Índice | Motivo |
| --- | --- | --- |
| `job` | `UNIQUE (url)` | BR-07 |
| `cv_version` | `UNIQUE (cv_id, number)` | Numeración de versiones |
| `job_match` | `UNIQUE (job_id, cv_version_id)`, `(cv_version_id, score DESC)` | Listado `GET /jobs?sort=score` |
| `application` | `(status, updated_at DESC)` | Tablero agrupado por estado |
| `application_event` | `(application_id, at)` | Historial |
| `crawl_run` | `(started_at DESC)` | Límite BR-08 |
| `ai_call` | `(created_at)` | Reporte de costo |
