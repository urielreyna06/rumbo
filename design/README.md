# Rumbo — Diseño de interfaz (exportación)

Diseño de referencia para implementar `apps/web` (React + Vite + Tailwind v4). Fuente viva en el lienzo de Claude: https://claude.ai/artifact/1p567Ca3CWWCwsXhfKvQRj

## Contenido de esta carpeta

| Archivo | Para qué sirve |
|---|---|
| `tokens.css` | Tokens de color (claro/oscuro), tipografía, radios y sombra. Se importa tal cual en `apps/web/src/index.css`. |
| `canvas/*.dc.html` | Código fuente de cada pantalla del lienzo. **No se abren en el navegador por sí solos** (dependen del runtime del lienzo); sirven como referencia exacta de estructura, estilos inline, textos y datos de ejemplo. |
| `canvas/canvas.json` | Índice del lienzo: posición y tamaño de cada pantalla. |

| Pantalla | Archivo | Ruta sugerida |
|---|---|---|
| Tokens y componentes | `canvas/Main.dc.html` | — |
| 1 · Inicio y carga del CV | `canvas/Inicio.dc.html` | `/` |
| 2 · Perfil | `canvas/Perfil.dc.html` | `/perfil` |
| 3 · Evaluación | `canvas/Evaluacion.dc.html` · móvil `canvas/EvaluacionMovil.dc.html` | `/evaluacion` |
| 4 · Radar de vacantes | `canvas/Radar.dc.html` | `/radar` |
| 5 · Tablero | `canvas/Tablero.dc.html` · móvil `canvas/TableroMovil.dc.html` | `/tablero` |
| 6 · Ajustes | `canvas/Ajustes.dc.html` | `/ajustes` |
| Estados vacío / cargando / error | `canvas/Estados.dc.html` | — |

## Fundamentos

- **Tipografía:** Inter (UI) y JetBrains Mono (citas del CV, versiones, nombres de archivo). Escala: score 64/72 · h1 28/36 · h2 20/28 · body 15/24 · sm 13/20 · xs 12/16.
- **Color:** un acento (azul petróleo `--acc`) y neutros fríos. Rojo, ámbar y verde solo para severidad y bandas.
- **Bandas del puntaje:** Bajo 0–49 → `sev-high` · Medio 50–69 → `sev-mid` · Bueno 70–84 → `accent` · Competitivo 85–100 → `ok`. El color de cada barra de categoría usa los mismos cortes sobre el porcentaje obtenido.
- **Espaciado:** base 4 px (Tailwind por defecto). Radios: 6 / 8 / 10 / 14 / full.
- **Accesibilidad:** contraste AA en ambos modos, `:focus-visible` con anillo del acento, objetivos táctiles ≥ 44 px, `aria-label` en botones de solo icono, `role="progressbar"` con valores en las barras, `aria-live` en el puntaje y en los estados de carga, `prefers-reduced-motion` respetado.
- **Responsivo:** desde 360 px. ≥ 761 px: barra lateral de 240 px. ≤ 760 px: barra inferior fija de 5 ítems (Perfil, Evaluación, Radar, Tablero, Ajustes) y el tablero pasa a pestañas por columna.

## Layout común (`AppShell`)

- **Barra lateral:** logo Rumbo (enlace a Inicio) + 5 ítems con icono; el activo lleva `aria-current="page"` y fondo `accent-soft`.
- **Encabezado:** "CV activo", nombre del archivo, versión (`v3`) en mono, píldora con puntaje + banda + texto "Puntaje orientativo" (oculto en móvil, pero la banda siempre visible), botón de modo claro/oscuro.
- **Contenido:** `max-width` 1120–1320 px centrado, padding 32 px.

## Componentes a crear

| Componente | Notas |
|---|---|
| `Button` | variantes `primary`, `secondary`, `ghost`, `danger`; alto 40 (44 en móvil) |
| `Chip` / `SkillChip` | `SkillChip` con botón quitar (`aria-label="Quitar React"`) |
| `SeverityBadge` | alta / media / baja con punto de color |
| `BandBadge`, `ScorePill`, `ScoreGauge` | número grande, banda, barra segmentada 50/20/15/15 con marcador |
| `CategoryBar` | nombre, `pts / peso`, barra con transición de ancho |
| `QuoteBlock` | `figure` + `figcaption` "Línea N · sección" + `blockquote` mono |
| `FindingCard` | estados: pendiente, editando, aplicado, descartado (con Deshacer) |
| `BeforeAfterEditor` | antes tachado sobre `sev-high-soft`; textarea "Después"; bloquea guardar si quedan `[corchetes]` |
| `ImprovementPlan`, `VersionTimeline` | lista por severidad; historial de versiones con puntaje |
| `JobCard`, `JobDetail`, `MatchBreakdown` | compatibilidad 0–100 con desglose 60/20/10/10, 3 coincidencias, ≤ 3 brechas |
| `KanbanColumn`, `ApplicationCard`, `ApplicationDetail` | botones mover ← / → con `aria-label="Mover a Aplicada"`; notas con "Guardar notas"; historial de estados |
| `Dropzone` | estados vacío, cargando ("Leyendo tu CV"), error (PDF escaneado), éxito |
| `Skeleton`, `InlineAlert`, `ConfirmDialog` | `ConfirmDialog` de borrado exige escribir BORRAR |

## Comportamiento por pantalla

**Inicio.** Dropzone (PDF, ≤ 5 MB, ≤ 4 páginas). Cargando muestra pasos (validar, extraer, calcular). Error: "Este PDF parece escaneado; sube uno con texto seleccionable" + cómo solucionarlo. Éxito: puntaje preliminar, secciones detectadas y el aviso de que nada se guarda hasta confirmar en Perfil.

**Perfil.** Secciones editables: contacto, resumen, experiencia (puestos con viñetas), educación, habilidades (chips), idiomas. Campos dudosos con borde/fondo `sev-mid` y el texto "Revisa este dato: …". Indicador "Cambios sin guardar", "Descartar cambios" y "Guardar versión vN" (deshabilitado sin cambios). Panel de versiones y lista "Revisa estos datos".

**Evaluación.** Puntaje grande con banda y "Puntaje orientativo" siempre visible; desglose de 8 categorías (Legibilidad 15, Secciones estándar 20, Contacto 10, Logros cuantificados 20, Verbos de acción 10, Fechas 10, Habilidades 10, Longitud 5). Hallazgos con dimensión (Claridad, Evidencia, Coherencia, Enfoque), severidad, cita exacta, problema, sugerencia y acciones Aplicar / Editar / Descartar. Aplicar abre el editor antes/después; "Guardar y recalcular" muestra "Recalculando…", anima el número y muestra "+N puntos". Plan de mejora ordenado por severidad e historial de versiones. Estados: evaluando (pasos visibles con skeleton) y error de IA ("El puntaje sigue disponible; la revisión no pudo completarse" + Reintentar).

**Radar.** Búsqueda con término sugerido desde el perfil y ubicación "Panamá"; "Buscar vacantes"; "Pegar una vacante". Filtros: compatibilidad mínima, fecha, modalidad (toggles `aria-pressed`). Lista ordenada por compatibilidad + panel de detalle con desglose, coincidencias, brechas, descripción, enlace a la fuente y "Guardar en el tablero". Estados: buscando, sin resultados, error de la fuente (resultados parciales).

**Tablero.** 4 columnas con contador (Por aplicar, Aplicada, Entrevista, Descartada); tarjeta con empresa, puesto, compatibilidad y último cambio; botones mover anterior/siguiente; panel de detalle con notas, enlace e historial. "Nueva postulación" abre un formulario en línea. En móvil: pestañas por columna y detalle en hoja inferior. Estados: vacío, cargando (contadores "–"), error.

**Ajustes.** Estado de IA, base de datos y crawler (Operativo / Degradado / Caído). Costo de IA acumulado del mes con límite USD 5 y desglose. "Borrar todos mis datos" con diálogo de confirmación.

## Reglas que la interfaz debe respetar

1. Ningún cambio al CV se guarda sin una acción explícita ("Guardar versión", "Guardar y recalcular").
2. Ningún botón dice "Postular"; los enlaces llevan a la fuente y el tablero solo registra el avance.
3. El puntaje siempre va acompañado de "orientativo".
4. Las sugerencias que requieren datos usan `[corchetes]`; Rumbo no inventa cifras y no permite guardar con corchetes pendientes.

## Mapeo pantalla → API (`/api/v1`)

| Pantalla | Endpoints |
|---|---|
| Inicio | `POST /cv` |
| Perfil | `GET /cv/current`, `PATCH /cv/current/profile`, `GET /cv/versions` |
| Evaluación | `POST /cv/versions/:id/evaluate`, `GET /evaluations/:id`, `PATCH /findings/:id`, `PUT /cv/current/text` |
| Radar | `POST /crawl`, `GET /jobs`, `POST /jobs/manual`, `POST /jobs/:id/explain`, `POST /applications` |
| Tablero | `GET /applications`, `POST /applications`, `PATCH /applications/:id` |
| Ajustes | `GET /health`, `DELETE /me/data` |

## Datos de ejemplo

Todos ficticios: Daniela Ríos Castillo (desarrolladora junior), CV `CV_Daniela_Rios_2026.pdf` v1–v4 (52 → 61 → 68 → 74), empresas Logística Istmo S.A., Clínica Altamira, TropiPay Labs, Banco Cuenca Azul, Grupo Mareas, Pixel Canal Studio, Logiq Panamá, Seguros Bahía y Rutas del Sur. Los arreglos completos están en el bloque `<script>` de cada `.dc.html` y sirven como fixtures para pruebas y para Storybook.
