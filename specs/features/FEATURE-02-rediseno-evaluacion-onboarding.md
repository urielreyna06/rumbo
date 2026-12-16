# FEATURE 02 · Rediseño de Evaluación y cierre del onboarding

**Tipo:** feature nueva sobre la aplicación existente · **Estado:** propuesta lista para implementar · **Fecha:** 15 dic 2026
**Depende de:** FEATURE 01 (`F-01-acceso-clerk-onboarding.md`) para rutas `/app/*`, sesión de Clerk y `user_id`
**Diseño:** lienzo de Rumbo, fila "Rediseño v2" → `design/canvas/OnbPaso4.dc.html`, `OnbPaso4Claro.dc.html`, `EvalV2.dc.html`, `EvalV2Claro.dc.html`
**Tokens:** `design/tokens.css` es la fuente de verdad (ya incluye el modo claro tenue en `:root` y el oscuro en `.dark`)

---

## 1. Resumen

Dos cambios en pantallas que ya existen:

1. **Paso 4 del onboarding:** el CV se sube y procesa dentro del onboarding. Al terminar se muestra solo una confirmación ("Listo para revisar") y un botón "Ir a evaluación →". **El puntaje y las observaciones no se revelan aquí.**
2. **`/app/evaluacion`:** pasa de tarjetas grandes y abiertas a una vista de baja carga cognitiva:
   - el puntaje en un panel lateral;
   - "Revisión crítica del CV" con tooltip explicativo;
   - filtros con conteo y progreso de revisión;
   - observaciones en acordeón.

Ningún dato existente se pierde. La API agrega campos y endpoints; no elimina ninguno.

## 2. Qué reemplaza

| Antes | Ahora (FEATURE 02) |
|---|---|
| F-01 · ACC-04, paso 4: "Subir mi CV" → enlace a Inicio, con opción "Lo haré después" | El paso 4 sube y procesa el CV en el mismo paso. No hay "Lo haré después": **el onboarding termina con un CV válido**. |
| Evaluación: puntaje grande arriba y desglose en tarjeta ancha | Puntaje compacto en un panel lateral derecho de 340 px, con desglose 2×4 colapsable |
| "Revisión adversarial", tarjetas abiertas | "Revisión crítica del CV", acordeón con 1 observación abierta |
| Error de IA como bloque naranja grande | Nota discreta de 1 línea cuando la revisión corrió en modo determinista |
| Acciones Aplicar / Editar / Descartar | Aplicar sugerencia (primaria) / Editar manualmente (secundaria) / Descartar (terciaria) |

## 3. Alcance

| Dentro | Fuera |
|---|---|
| Paso 4 con estados procesando, listo y error | Cambiar el pipeline de extracción del PDF |
| Transición suave del onboarding a Evaluación | Animaciones decorativas |
| Panel de puntaje, desglose colapsable y nota "orientativo" | Cambiar las reglas o pesos del puntaje |
| Tooltip de "Revisión crítica del CV" | Rediseño de Perfil, Radar, Tablero o Ajustes |
| Filtros con conteo, progreso y acordeón | Ordenar u ocultar observaciones con arrastrar y soltar |
| Campos nuevos en la API (`summary`, `analysisMode`, estados) | Cambiar el modelo que hace la revisión |
| "Regenerar CV en PDF": ver decisión D2 (§9) | |

## 4. Historias y criterios de aceptación

### Onboarding · paso 4

| ID | Historia | Criterios de aceptación |
|---|---|---|
| F02-01 | Como usuario nuevo, quiero subir mi CV en el último paso del onboarding. | El paso 4 muestra una zona de carga (PDF, máx. 5 MB, 4 páginas). Al elegir el archivo pasa a "Procesando tu CV" con indicador y nombre del archivo. |
| F02-02 | Como usuario, quiero confirmar que mi CV se procesó sin ver todavía el puntaje. | Con un PDF válido: se ocultan las opciones de carga y se muestra la tarjeta con check verde, nombre del archivo (mono), páginas y tamaño, badge "Listo para revisar" y el enlace "Cambiar archivo". **No aparece ningún puntaje, banda ni observación.** |
| F02-03 | Como usuario, quiero ir a mi evaluación con un solo botón. | Un único botón primario centrado "Ir a evaluación →". Al pulsarlo se marca el onboarding como completo y se navega a `/app/evaluacion` con transición suave (§7.4). |
| F02-04 | Como usuario, quiero cambiar el archivo si me equivoqué. | "Cambiar archivo" abre el selector; el nuevo PDF reemplaza al anterior (sigue siendo `v1`) y vuelve a "Procesando". |
| F02-05 | Como usuario, quiero entender por qué falló mi PDF. | PDF escaneado, mayor a 5 MB o de más de 4 páginas: mensaje específico de 1 línea y la zona de carga sigue disponible. El botón "Ir a evaluación" no aparece hasta tener un CV válido. |

### Evaluación

| ID | Historia | Criterios de aceptación |
|---|---|---|
| F02-06 | Como usuario, quiero ver en una sola fila qué estoy mirando y qué puedo hacer. | Título "Evaluación del CV", subtítulo con versión (mono) y hora de evaluación. A la derecha, el grupo "Reevaluar" · "Regenerar CV en PDF". |
| F02-07 | Como usuario, quiero ver mi puntaje sin que tape las observaciones. | Panel lateral derecho de 340 px (en pantallas < 900 px pasa debajo de las observaciones): número en mono, `/100`, banda (Bajo / Medio / Bueno / Competitivo), escala con marcador y la nota "Orientativo, no es un filtro automático". |
| F02-08 | Como usuario, quiero el desglose sin que ocupe espacio. | "Desglose por categoría" colapsable (abierto por defecto), 8 barras en cuadrícula 2×4 con `puntos/peso`. El estado abierto o cerrado se recuerda por usuario (localStorage). |
| F02-09 | Como usuario, quiero entender qué es la revisión crítica. | Junto al título "Revisión crítica del CV", botón (i) con tooltip al hacer hover **y** al recibir foco: "Analiza tu CV como un reclutador exigente para detectar puntos débiles antes de postular." Se cierra con Esc, al salir con el mouse o al perder el foco. |
| F02-10 | Como usuario, quiero saber si la revisión se hizo sin IA. | Si `analysisMode = 'deterministic'`: una línea gris con ícono, "Revisión generada con reglas locales (modo determinista); la IA no estaba disponible." Nada más cambia en la pantalla. |
| F02-11 | Como usuario, quiero filtrar y ver mi avance. | Pills con conteo: Pendientes, Severidad alta, Severidad media, Aplicados, Descartados (reglas en §6). Filtro inicial: Pendientes. A la derecha: "N de M observaciones revisadas" con una barra mínima. |
| F02-12 | Como usuario, quiero escanear las observaciones rápido. | Cada fila cerrada muestra solo: pill de severidad, categoría (Claridad / Evidencia / Coherencia / Enfoque), resumen de 1 línea (truncado con elipsis) y chevron. La primera observación pendiente de severidad alta viene abierta. |
| F02-13 | Como usuario, quiero ver el detalle al expandir. | Al expandir: (1) cita exacta en bloque mono con "línea N · verificada"; (2) "Qué mejorar" y "Sugerencia accionable" lado a lado, la sugerencia con fondo de acento suave; (3) barra de acciones: "Aplicar sugerencia", "Editar manualmente", "Descartar". |
| F02-14 | Como usuario, quiero aplicar una mejora con control. | "Aplicar sugerencia" abre el editor con la sugerencia escrita; "Editar manualmente" lo abre con la línea original. "Guardar y recalcular" queda deshabilitado mientras haya texto entre `[corchetes]`. Al guardar: nueva versión, puntaje actualizado, "+N puntos" en el panel y la fila marcada "Aplicada" con check verde. |
| F02-15 | Como usuario, quiero descartar y poder arrepentirme. | "Descartar" cierra la fila, la atenúa (opacidad 55 %), tacha el resumen y muestra "Deshacer". Deshacer la devuelve a pendiente. |

## 5. Cambios en la API y los datos

### 5.1 Modelo

**`finding`** (agregar):

| Campo | Tipo | Regla |
|---|---|---|
| `summary` | `text not null` | Resumen del problema en ≤ 90 caracteres, en español, sin punto final. Lo genera el Revisor; en modo determinista sale de la plantilla de la regla. Migración: para filas viejas, primeros 90 caracteres de `problem`. |
| `status` | `enum('pending','applied','discarded') default 'pending'` | Si hoy existe otro campo de estado, mapearlo. |
| `applied_in_version_id` | `uuid null` | Versión creada al aplicar |
| `quote_verified` | `boolean not null default true` | Siempre `true`: las citas no verificadas ya se descartan antes de guardar. Se expone para que la UI no tenga que asumirlo. |

**`evaluation`** (agregar):

| Campo | Tipo | Regla |
|---|---|---|
| `analysis_mode` | `enum('ai','deterministic') not null default 'ai'` | `deterministic` cuando el Revisor falló y se usaron solo reglas locales |

**Revisor (agente IA):** agregar `summary` al esquema Zod de salida `Finding` (`z.string().min(10).max(90)`). La validación de citas no cambia.

### 5.2 Endpoints

| Método | Ruta | Cambio |
|---|---|---|
| POST | `/api/v1/onboarding/cv` | **Nuevo.** Multipart con el PDF. Usa el mismo pipeline que `POST /cv` (extracción + puntaje + revisión) y crea `v1`. **La respuesta no incluye puntaje ni observaciones:** `{ fileName, pages, sizeBytes, status: 'ready' }`. Errores: `422 scanned_pdf`, `413 too_large`, `422 too_many_pages`. Si se llama de nuevo antes de completar el onboarding, reemplaza el `v1` anterior. |
| PUT | `/api/v1/me/onboarding` | (F-01) Ahora exige que exista un CV `v1` procesado; si no, `409 cv_required`. |
| GET | `/api/v1/evaluations/:id` | Agrega `analysisMode`, `counts` y en cada finding `summary`, `status`, `quoteVerified`, `appliedInVersion`. |
| POST | `/api/v1/findings/:id/apply` | **Nuevo** (o adaptar el flujo actual). Body `{ text }`. Rechaza con `422 unresolved_placeholders` si `text` contiene `[...]`. Crea versión nueva, recalcula el puntaje y responde `{ newVersion, score, delta, categories }`. |
| PATCH | `/api/v1/findings/:id` | Body `{ status: 'discarded' \| 'pending' }` para descartar y deshacer. |
| POST | `/api/v1/cv/versions/:id/evaluate` | Botón "Reevaluar" (ya existe; sin cambios). |
| POST | `/api/v1/cv/versions/:id/pdf` | Solo si se aprueba D2 (§9). |

Forma de `counts` (la calcula la API para que la UI no recalcule):

```json
{ "pending": 5, "high": 2, "medium": 3, "applied": 0, "discarded": 0, "reviewed": 0, "total": 5 }
```

## 6. Reglas de la lista de observaciones

| Regla | Definición |
|---|---|
| Orden | Severidad (alta → media → baja), luego número de línea ascendente |
| Pendientes | `status = 'pending'` (incluye la que se está editando) |
| Severidad alta / media | Todas las de esa severidad, **en cualquier estado** |
| Aplicados / Descartados | Por `status` |
| Revisadas | `applied + discarded` |
| Fila abierta por defecto | La primera pendiente de severidad alta; si no hay, ninguna |
| Varias abiertas | Permitido; cada fila se abre y cierra sola |
| Al descartar | La fila se cierra; si el filtro es "Pendientes", sale de la lista |
| Filtro vacío | Mensaje "No hay observaciones en este filtro." |

## 7. Cambios en el frontend

### 7.1 Componentes nuevos (`apps/web/src/features/evaluation/`)

| Componente | Responsabilidad |
|---|---|
| `EvaluationHeader` | Título, subtítulo y grupo de acciones |
| `ScorePanel` | Número, banda, escala, nota "orientativo" y delta |
| `CategoryGrid` | 8 barras 2×4, colapsable, estado en localStorage (`rumbo:eval:bars-open`) |
| `InfoTooltip` | Botón (i) + `role="tooltip"`, `aria-describedby`; hover, foco y Esc |
| `AnalysisModeNote` | La línea de modo determinista |
| `FindingsToolbar` | `FilterPills` (`aria-pressed`) + `ReviewProgress` (`aria-live="polite"`) |
| `FindingsAccordion` | Lista `<ul>`; cada `FindingRow` usa un `<button aria-expanded aria-controls>` |
| `FindingDetail` | Cita, "Qué mejorar", "Sugerencia accionable" y acciones |
| `FindingEditor` | Textarea, validación de `[corchetes]`, "Guardar y recalcular" / "Cancelar" |

Para el tooltip y el acordeón puedes usar primitivas headless (por ejemplo Radix Tooltip y Accordion) si ya están en el proyecto. Si no, los criterios de F02-09 y F02-12 bastan con HTML nativo.

### 7.2 Onboarding

- Paso 4 con tres estados: `idle` (zona de carga), `processing` y `ready`, más los errores de F02-05.
- Mutación con TanStack Query sobre `POST /onboarding/cv`. Al estar `ready`, "Ir a evaluación →" llama a `PUT /me/onboarding` y luego navega.

### 7.3 Datos en Evaluación

- Query `['evaluation', id]`. Las mutaciones `apply` y `patch` invalidan esa query y la del CV activo, que actualiza el puntaje del encabezado.
- Actualización optimista para Descartar y Deshacer.

### 7.4 Transición del onboarding a Evaluación

- Usar la View Transitions API mediante React Router (`<Link viewTransition>` o `navigate(to, { viewTransition: true })`, disponible en React Router 6.24+ y 7).
- Fallback sin soporte: fade de 300 ms de la tarjeta (`opacity` + `translateY(-8px)`), como en el diseño.
- Con `prefers-reduced-motion: reduce`, navegación sin animación (ya cubierto en `tokens.css`).

### 7.5 Tema

- `tokens.css` del repo ya define el **claro tenue** en `:root` y el oscuro en `.dark`. Los archivos de diseño v2 usan nombres cortos; la equivalencia:

| Diseño v2 | `tokens.css` | Utilidad Tailwind |
|---|---|---|
| `--accs` | `--acc-s` | `bg-accent-soft` |
| `--onacc` | `--on-acc` | `text-on-accent` |
| `--his`, `--mds`, `--oks` | `--hi-s`, `--md-s`, `--ok-s` | `bg-sev-high-soft`, `bg-sev-mid-soft`, `bg-ok-soft` |
| `--tipbg` / `--tipfg` | (nuevo) | Tooltip invertido: `bg-ink text-canvas` |

- Radios: tarjetas `rounded-xl` (14 px), controles `rounded-md` (8 px).

## 8. Accesibilidad

- Contraste AA verificado en ambos temas para texto (≥ 4.5:1) y controles (≥ 3:1).
- Tooltip accesible por teclado (foco + Esc) y anunciado con `aria-describedby`.
- Acordeón: `aria-expanded`, `aria-controls` y foco visible en cada fila.
- Cambios de puntaje y progreso anunciados con `aria-live="polite"`.
- Nunca usar solo color para la severidad: la pill siempre lleva el texto (Alta / Media / Baja).

## 9. Decisiones abiertas

| ID | Tema | Opciones | Recomendación |
|---|---|---|---|
| D1 | ¿El onboarding exige CV para terminar? | a) Obligatorio (como el diseño) · b) Permitir saltarlo | **a)**, porque el diseño quitó "Lo haré después". Si se elige b), agregar un enlace terciario "Saltar por ahora" y mostrar el estado vacío de Evaluación. |
| D2 | "Regenerar CV en PDF" | a) Implementarlo ahora (`@react-pdf/renderer` en la API, plantilla simple desde la versión actual) · b) Mostrarlo deshabilitado con tooltip "Próximamente" | **b)** para esta entrega: no estaba en el PRD y suma riesgo. a) como FEATURE 03. |
| D3 | Resumen de 1 línea | a) Lo genera la IA · b) Se recorta de `problem` | **a)** con b) como respaldo en modo determinista y para datos viejos |

## 10. Plan de trabajo

| PR | Contenido | Depende de |
|---|---|---|
| 1 | Migración: `summary`, `status`, `applied_in_version_id`, `quote_verified`, `analysis_mode` + backfill | F-01 PR 4 |
| 2 | Revisor con `summary`; `GET /evaluations/:id` con `counts` y `analysisMode` | 1 |
| 3 | `POST /findings/:id/apply` y `PATCH /findings/:id` | 1 |
| 4 | UI Evaluación: encabezado, `ScorePanel`, `CategoryGrid`, `InfoTooltip`, `AnalysisModeNote` | 2 |
| 5 | UI Evaluación: `FindingsToolbar`, acordeón, detalle, editor y estados | 3, 4 |
| 6 | `POST /onboarding/cv` + paso 4 (estados y errores) + regla `cv_required` | F-01 PR 5 |
| 7 | Transición a Evaluación + botón "Regenerar CV en PDF" según D2 | 5, 6 |
| 8 | Pruebas (§11) y ajuste visual en ambos temas | 5–7 |

## 11. Pruebas

- **API:** `apply` con corchetes → 422; `apply` válido crea versión y devuelve `delta`; `PATCH` descartar/deshacer; `counts` correcto en cada combinación; `POST /onboarding/cv` no expone puntaje.
- **Componentes:** tooltip abre con hover y foco y cierra con Esc; cada filtro muestra lo que dice §6; la fila por defecto abierta es la primera alta pendiente; progreso "N de M" se actualiza.
- **E2E:** registro → onboarding → subir PDF → "Listo para revisar" sin puntaje visible → "Ir a evaluación" → aplicar una sugerencia → el puntaje sube y aparece "Aplicada". PDF escaneado en el paso 4 muestra su error.
- **Visual:** capturas de Evaluación en oscuro y claro tenue a 1280 px y en móvil (panel debajo).

## 12. Definición de terminado

- [ ] F02-01 a F02-15 cumplidos.
- [ ] El paso 4 nunca muestra puntaje ni observaciones.
- [ ] Ninguna llamada de la UI recalcula conteos que ya da la API.
- [ ] Ambos temas usan solo variables de `tokens.css` (sin colores sueltos en componentes).
- [ ] D1, D2 y D3 decididas y anotadas en este archivo.
- [ ] La suite existente sigue en verde.

## 13. Decisiones resueltas (15 dic 2026)

- **D1 = a) (CV obligatorio al completar onboarding):** El paso 4 exige subir y procesar un CV PDF válido y elimina `"Lo haré después"`. En `PUT /api/v1/me/onboarding`, cuando el cliente envía `requireCv: true`, la API valida la existencia de un CV `v1` procesado y responde `409 CV_REQUIRED` si falta (preservando compatibilidad con llamadas programáticas previas sin `requireCv`).
- **D2 = a) ("Regenerar CV en PDF" habilitado):** Reutiliza el flujo editorial ATS implementado en `#57` (`CvExportModal.tsx`), abierto directamente desde el grupo de acciones de `EvaluationHeader`.
- **D3 = a) + b) (Resumen de 1 línea en observaciones):** `summary` (máx. 90 caracteres, sin punto final) generado por el Revisor y por las reglas deterministas de respaldo, con recorte automático de `problem` como fallback para filas previas.
