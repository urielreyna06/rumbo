# Rumbo: contrato de la API REST

Fuente: PRD §6.6. Servicio `api` (Bun + Hono). Los esquemas Zod viven en `packages/shared` y de ellos se genera el OpenAPI (`/api/v1/openapi.json`). Si este archivo y los esquemas difieren, manda el esquema y se corrige este archivo en el mismo PR.

## 1. Convenciones

- **Base:** `/api/v1`. Solo la web habla con la API (PRD §6.1).
- **Formato:** JSON en UTF-8, salvo `POST /cv` (multipart). Claves en `snake_case`, igual que la base de datos.
- **Fechas:** ISO 8601 en UTC (`2026-12-04T15:30:00.000Z`).
- **IDs:** `uuid`.
- **Validación:** cada endpoint valida cuerpo, parámetros y query con Zod (RNF-09). Cuerpo JSON máximo 256 KB; multipart máximo 5 MB.
- **Trazabilidad:** cada respuesta lleva el encabezado `X-Request-Id`, que también aparece en los logs JSON (RNF-14).
- **Sin autenticación:** una cuenta local por instancia (L4).

## 2. Errores

Todos los errores usan la misma envoltura:

```json
{ "error": { "code": "PDF_SCANNED", "message": "Este PDF parece escaneado; sube uno con texto seleccionable." } }
```

`code` es estable y en `SCREAMING_SNAKE_CASE`; `message` está en español y se puede mostrar tal cual.

| HTTP | `code` | Cuándo |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | El cuerpo, los parámetros o la query no pasan Zod |
| 404 | `NOT_FOUND` | El recurso no existe |
| 404 | `NO_ACTIVE_CV` | Se pide `/cv/current` sin un CV subido |
| 409 | `INVALID_TRANSITION` | Cambio de estado no válido o vacante fuera del top 10 |
| 413 | `FILE_TOO_LARGE` | PDF > 5 MB (L2) |
| 415 | `UNSUPPORTED_FORMAT` | El archivo no es PDF (RF-01) |
| 422 | `PDF_TOO_MANY_PAGES` | PDF > 4 páginas (L2) |
| 422 | `PDF_SCANNED` | Texto extraído < 100 palabras (RF-02) |
| 422 | `PENDING_PLACEHOLDERS` | El texto guardado conserva `[corchetes]` de una sugerencia (UI-4) |
| 429 | `CRAWL_RATE_LIMITED` | Otra corrida en el último minuto (BR-08) |
| 502 | `AI_INVALID_OUTPUT` | La IA falló la validación Zod dos veces (BR-04); no se guarda nada |
| 502 | `CRAWLER_SOURCE_ERROR` | La fuente de vacantes falló |
| 503 | `AI_UNAVAILABLE` | No hay respuesta de la API de Anthropic (RNF-05) |
| 503 | `AI_TIMEOUT` | El proveedor de IA no respondió dentro de 25 s |
| 503 | `MCP_UNAVAILABLE` | El servidor MCP no responde |
| 500 | `INTERNAL_ERROR` | Error no previsto; el mensaje no expone detalles |

## 3. Tipos compartidos

Definidos en `packages/shared` (nombres de los esquemas Zod):

```ts
type Band = "bajo" | "medio" | "bueno" | "competitivo";
type Severity = "alta" | "media" | "baja";
type Dimension = "claridad" | "evidencia" | "coherencia" | "enfoque";
type FindingStatus = "abierto" | "aplicado" | "descartado";
type AppStatus = "por_aplicar" | "aplicada" | "entrevista" | "descartada";
type Modality = "presencial" | "hibrido" | "remoto";
type Part = { points: number; weight: number };

type Profile = {
  contact: { name: string; email?: string; phone?: string; location?: string; links: string[] };
  summary?: string;
  experience: { title: string; company: string; start?: string; end?: string; bullets: string[] }[];
  education: { degree: string; institution: string; start?: string; end?: string }[];
  skills: string[];
  languages: { name: string; level?: string }[];
  low_confidence: string[]; // rutas de campos dudosos, p. ej. "experience[1].end" (RF-05)
};

type AtsBreakdown = Record<
  "readability" | "sections" | "contact" | "quantified" | "action_verbs" | "dates" | "skills" | "length",
  Part
>;
type MatchBreakdown = Record<"skills" | "similarity" | "location" | "experience", Part>;

type Finding = {
  id: string; dimension: Dimension; severity: Severity;
  quote: string; problem: string; suggestion: string; status: FindingStatus;
};
type PlanItem = { finding_id: string; severity: Severity; category: keyof AtsBreakdown; action: string };
type MatchExplanation = {
  matches: { skill: string; reason: string }[]; // exactamente 3
  gaps: { skill: string; reason: string }[];    // 0 a 3
};
```

## 4. Endpoints

Resumen (17):

| # | Método | Ruta | Requisitos |
| --- | --- | --- | --- |
| 1 | GET | `/health` | RNF-01 |
| 2 | POST | `/cv` | RF-01 a RF-03 |
| 3 | GET | `/cv/current` | RF-04 |
| 4 | PATCH | `/cv/current/profile` | RF-04 |
| 5 | PUT | `/cv/current/text` | RF-11, RF-12 |
| 6 | GET | `/cv/versions` | RF-13 |
| 7 | POST | `/cv/versions/:id/evaluate` | RF-06 a RF-10 |
| 8 | GET | `/evaluations/:id` | RF-10 |
| 9 | PATCH | `/findings/:id` | RF-11 |
| 10 | POST | `/crawl` | RF-15, RF-16 |
| 11 | GET | `/jobs` | RF-17, RF-20 |
| 12 | POST | `/jobs/manual` | RF-19 |
| 13 | POST | `/jobs/:id/explain` | RF-18 |
| 14 | GET | `/applications` | RF-23 |
| 15 | POST | `/applications` | RF-21, RF-22 |
| 16 | PATCH | `/applications/:id` | RF-23, RF-24 |
| 17 | DELETE | `/me/data` | RNF-08 |

### 4.1 `GET /health`

Estado de api, db, mcp, crawler e IA. Lo usan Ajustes y el healthcheck de Compose.

**200**

```json
{
  "status": "ok",
  "services": { "api": "ok", "db": "ok", "mcp": "ok", "crawler": "ok", "ai": "degraded" },
  "ai_cost_usd": { "month": 0.42, "limit": 5 }
}
```

`status` es `ok` si `api`, `db` y `mcp` están en `ok`; si no, `degraded`. Cada servicio: `ok | degraded | down`.

### 4.2 `POST /cv`

Sube el PDF, extrae el texto y el perfil, y crea la versión 1 (`source: "upload"`). Pasos: validar formato y tamaño → extraer texto → agente Extractor (vía MCP) → puntaje ATS.

**Petición:** `multipart/form-data` con el campo `file` (PDF).

**201**

```json
{
  "cv": { "id": "…", "filename": "CV_Daniela_Rios_2026.pdf", "uploaded_at": "2026-12-01T14:00:00.000Z" },
  "version": { "id": "…", "number": 1, "source": "upload", "created_at": "…" },
  "profile": { "contact": { "name": "Daniela Ríos Castillo", "links": [] }, "experience": [], "education": [], "skills": [], "languages": [], "low_confidence": [] },
  "ats": { "score": 52, "band": "medio", "label": "orientativo" },
  "ai_ok": true
}
```

Si la IA falla, responde **201** con `profile: null` y `ai_ok: false`: el texto y el puntaje se guardan igual (RNF-05).

**Errores:** 413 `FILE_TOO_LARGE`, 415 `UNSUPPORTED_FORMAT`, 422 `PDF_TOO_MANY_PAGES`, 422 `PDF_SCANNED`.

### 4.3 `GET /cv/current`

Versión actual (la de mayor `number`) con su perfil y último puntaje.

**200**

```json
{
  "cv": { "id": "…", "filename": "CV_Daniela_Rios_2026.pdf" },
  "version": { "id": "…", "number": 3, "source": "edit", "text": "…", "created_at": "…" },
  "profile": { "…": "Profile" },
  "ats": { "evaluation_id": "…", "score": 68, "band": "medio", "label": "orientativo" }
}
```

`ats` es `null` si la versión no se ha evaluado. **Errores:** 404 `NO_ACTIVE_CV`.

### 4.4 `PATCH /cv/current/profile`

Guarda el perfil editado y crea una versión nueva (`source: "edit"`). Solo se llama tras «Guardar versión» (BR-02).

**Petición**

```json
{ "profile": { "…": "Profile completo" } }
```

**201**

```json
{ "version": { "id": "…", "number": 4, "source": "edit", "created_at": "…" }, "profile": { "…": "Profile" } }
```

**Errores:** 400 `VALIDATION_ERROR`, 404 `NO_ACTIVE_CV`.

### 4.5 `PUT /cv/current/text`

Guarda el texto mejorado, crea una versión y recalcula el puntaje ATS en < 2 s (RF-11, RF-12). Si se envía `finding_id`, ese hallazgo pasa a `aplicado`.

**Petición**

```json
{ "text": "…texto completo del CV…", "finding_id": "…" }
```

**201**

```json
{
  "version": { "id": "…", "number": 4, "source": "edit", "created_at": "…" },
  "ats": { "evaluation_id": "…", "score": 74, "band": "bueno", "label": "orientativo", "breakdown": { "…": "AtsBreakdown" } },
  "delta": 6
}
```

`delta` = puntaje nuevo − puntaje de la versión anterior. **Errores:** 400 `VALIDATION_ERROR`, 404 `NO_ACTIVE_CV`, 422 `PENDING_PLACEHOLDERS`.

### 4.6 `GET /cv/versions`

Historial de versiones con su puntaje (RF-13), de la más reciente a la más antigua.

**200**

```json
{
  "versions": [
    { "id": "…", "number": 4, "source": "edit", "created_at": "…", "score": 74, "band": "bueno" },
    { "id": "…", "number": 1, "source": "upload", "created_at": "…", "score": 52, "band": "medio" }
  ]
}
```

### 4.7 `POST /cv/versions/:id/evaluate`

Calcula el puntaje ATS (determinista) y ejecuta la revisión adversarial. Descarta los hallazgos cuya cita no está en el texto (RF-09) y genera el plan de mejora (RF-10).

**Petición:** sin cuerpo.

**201**

```json
{
  "evaluation": {
    "id": "…", "cv_version_id": "…", "score": 61, "band": "medio", "label": "orientativo",
    "breakdown": {
      "readability": { "points": 15, "weight": 15 }, "sections": { "points": 16, "weight": 20 },
      "contact": { "points": 7.5, "weight": 10 }, "quantified": { "points": 8, "weight": 20 },
      "action_verbs": { "points": 6, "weight": 10 }, "dates": { "points": 5, "weight": 10 },
      "skills": { "points": 10, "weight": 10 }, "length": { "points": 5, "weight": 5 }
    },
    "created_at": "…"
  },
  "findings": [
    { "id": "…", "dimension": "evidencia", "severity": "alta", "quote": "Mejoré el sistema de inventario", "problem": "No cuantifica el impacto.", "suggestion": "Reduje en [X] % el tiempo de conteo del inventario…", "status": "abierto" }
  ],
  "plan": [ { "finding_id": "…", "severity": "alta", "category": "quantified", "action": "Cuantifica el logro" } ],
  "review": { "ok": true, "discarded_quotes": 1 }
}
```

`findings` tiene entre 3 y 12 elementos (RF-08). Si la IA está configurada pero la revisión falla (sin respuesta, timeout, salida inválida o todas las citas descartadas), responde **201** con el puntaje, los hallazgos deterministas del fallback (citas verificadas; la salida inválida de la IA nunca se guarda, BR-04), `ai_mode: "fallback"` y `review: { "ok": false, "error_code": "<AI_UNAVAILABLE|AI_TIMEOUT|AI_INVALID_OUTPUT|MCP_UNAVAILABLE>" }` con el código real (RNF-05; la UI explica el motivo y avisa que los hallazgos vienen del análisis determinista). Sin clave de IA, `ai_mode: "heuristic"` y `review.ok: true`.

**Errores:** 404 `NOT_FOUND`.

### 4.8 `GET /evaluations/:id`

Misma forma que la respuesta 201 de `POST /cv/versions/:id/evaluate`. **200** o 404 `NOT_FOUND`.

### 4.9 `PATCH /findings/:id`

Cambia el estado de un hallazgo (aplicar, descartar o deshacer).

**Petición**

```json
{ "status": "descartado" }
```

**200**

```json
{ "finding": { "id": "…", "status": "descartado", "…": "Finding" } }
```

**Errores:** 400 `VALIDATION_ERROR`, 404 `NOT_FOUND`.

### 4.10 `POST /crawl`

Ejecuta el crawler vía la herramienta MCP `search_jobs`, guarda solo las vacantes nuevas (upsert por URL, BR-07) y calcula la compatibilidad con la versión actual. Máximo 50 vacantes y una corrida por minuto (BR-08).

**Petición**

```json
{ "query": "desarrollador junior react", "location": "Panamá" }
```

`location` es opcional; por defecto `Panamá` (RF-15).

**201**

```json
{
  "run": { "id": "…", "query": "desarrollador junior react", "location": "Panamá", "started_at": "…", "finished_at": "…", "found": 34, "inserted": 21, "error": null }
}
```

**Errores:** 400 `VALIDATION_ERROR`, 429 `CRAWL_RATE_LIMITED` (con encabezado `Retry-After`), 502 `CRAWLER_SOURCE_ERROR` (el `run` se guarda con `error`).

### 4.11 `GET /jobs`

Vacantes con su compatibilidad respecto a la versión actual.

**Query:** `sort` = `score` (defecto) | `date`; `limit` = 1–100 (defecto 50); `modality` = `presencial | hibrido | remoto`; `min_score` = 0–100 (opcional).

**200**

```json
{
  "jobs": [
    {
      "id": "…", "url": "https://…", "title": "Desarrollador Frontend Junior", "company": "TropiPay Labs",
      "location": "Ciudad de Panamá", "modality": "hibrido", "source": "indeed", "posted_at": "…",
      "match": {
        "score": 82,
        "breakdown": { "skills": { "points": 48, "weight": 60 }, "similarity": { "points": 14, "weight": 20 }, "location": { "points": 10, "weight": 10 }, "experience": { "points": 10, "weight": 10 } },
        "explanation": null,
        "skills_pending": false
      }
    }
  ]
}
```

### 4.12 `POST /jobs/manual`

Registra una vacante pegada; se procesa igual que una del crawler (RF-19). Si no hay `url`, se genera `manual:<sha256>`.

**Petición**

```json
{ "title": "Analista de datos", "company": "Seguros Bahía", "url": "https://…", "location": "Panamá", "modality": "remoto", "description": "…" }
```

`title`, `company` y `description` son obligatorios.

**201** (o **200** si la URL ya existía y se actualizó): `{ "job": { "…": "misma forma que un elemento de GET /jobs" } }`.

**Errores:** 400 `VALIDATION_ERROR`.

### 4.13 `POST /jobs/:id/explain`

Genera (o devuelve si ya existe) la explicación de compatibilidad. Solo para vacantes en el top 10 de la versión actual (L8).

**200**

```json
{
  "explanation": {
    "matches": [ { "skill": "React", "reason": "Aparece en tu experiencia en Pixel Canal Studio." } ],
    "gaps": [ { "skill": "Docker", "reason": "La vacante lo pide y no aparece en tu CV." } ]
  }
}
```

**Errores:** 404 `NOT_FOUND`, 409 `INVALID_TRANSITION` (no está en el top 10), 502 `AI_INVALID_OUTPUT`, 503 `AI_UNAVAILABLE`.

### 4.14 `GET /applications`

Tarjetas agrupadas por estado.

**200**

```json
{
  "columns": {
    "por_aplicar": [ { "id": "…", "job_id": "…", "company": "Banco Cuenca Azul", "title": "Desarrollador Backend Jr.", "url": "https://…", "status": "por_aplicar", "match_score": 76, "notes": null, "created_at": "…", "updated_at": "…" } ],
    "aplicada": [], "entrevista": [], "descartada": []
  }
}
```

### 4.15 `POST /applications`

Crea una tarjeta en `por_aplicar` desde una vacante (RF-21) o a mano (RF-22). Registra el primer `application_event` (`from_status: null`).

**Petición (desde vacante)**

```json
{ "job_id": "…" }
```

**Petición (a mano)**

```json
{ "company": "Grupo Mareas", "title": "Soporte TI", "url": "https://…", "date": "2026-12-05", "notes": "Referido por un amigo" }
```

**201**

```json
{ "application": { "id": "…", "status": "por_aplicar", "…": "Application" }, "events": [ { "from_status": null, "to_status": "por_aplicar", "at": "…" } ] }
```

**Errores:** 400 `VALIDATION_ERROR`, 404 `NOT_FOUND` (`job_id` inexistente).

### 4.16 `PATCH /applications/:id`

Cambia estado y/o notas. Cada cambio de estado registra un `application_event` con la fecha (RF-23).

**Petición**

```json
{ "status": "entrevista", "notes": "Entrevista técnica el 10 dic" }
```

Al menos uno de los dos campos.

**200**

```json
{
  "application": { "id": "…", "status": "entrevista", "updated_at": "…", "…": "Application" },
  "events": [
    { "from_status": null, "to_status": "por_aplicar", "at": "…" },
    { "from_status": "por_aplicar", "to_status": "aplicada", "at": "…" },
    { "from_status": "aplicada", "to_status": "entrevista", "at": "…" }
  ]
}
```

**Errores:** 400 `VALIDATION_ERROR`, 404 `NOT_FOUND`, 409 `INVALID_TRANSITION` (mismo estado que el actual).

### 4.17 `DELETE /me/data`

Borra todos los datos de la persona: tablas y archivos del volumen privado (RNF-08). La UI exige escribir BORRAR antes de llamar.

**Petición**

```json
{ "confirm": "BORRAR" }
```

**204** sin cuerpo. **Errores:** 400 `VALIDATION_ERROR` si falta la confirmación.
