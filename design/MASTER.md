# Rumbo — Design System Contract (`MASTER.md`)

Fuente única de diseño para la interfaz web de Rumbo (basada en `web-ui-review`: modos de superficie, tokens CSS unificados, controles consistentes y evidencia visual Check 0).

## 1. Modos de superficie por vista

| Vista | Modo | Prioridad de diseño |
|---|---|---|
| `/` (`Landing`) | `Persuade` | Propuesta de valor clara, jerarquía limpia, CTA único. |
| `/ingresar`, `/crear-cuenta` (`AuthPage`) | `Operate` | Fricción mínima, marca **Rumbo** visible, 100% español. |
| `/onboarding`, `/app/inicio` | `Operate` | Progreso explícito, drag & drop real, transición guiada hacia el primer feedback. |
| `/app/perfil`, `/app/evaluacion`, `/app/radar`, `/app/tablero`, `/app/ajustes` | `Operate` | Escaneabilidad, controles consistentes, cero jerga técnica en copy, cero scrollbars chillones. |
| Exportación CV / PDF (`#57`) | `Read` | Tipografía editorial ATS, paginación limpia A4/Carta, texto seleccionable, cero cajas pesadas. |

## 2. Tokens de color (modo claro tenue + modo oscuro)

Sincronizados entre `design/tokens.css` y `apps/web/src/index.css`. Todos los pares cumplen WCAG AA (`>= 4.5:1` texto, `>= 3:1` controles).

### Modo claro tenue (`:root`) — sin blanco puro deslumbrante
- `--bg: #ECEEE9` (lienzo piedra suave, reduce deslumbramiento)
- `--sf: #F6F7F4` (superficie de tarjetas y paneles)
- `--sf2: #E4E7E1` (superficie secundaria, inputs en reposo, pistas)
- `--bd: #CFD5CC` (bordes y divisores definidos >= 3:1 en controles)
- `--tx: #141B22` (texto principal)
- `--tx2: #3F4A56` (texto secundario)
- `--tx3: #566370` (metadatos / placeholders legibles)
- `--acc: #0B6384` (acento primario)
- `--on-acc: #F7F9FA`
- `--acc-s: #DCEBF1`
- `--hi: #B42318` / `--hi-s: #F5E3E2`
- `--md: #9A4808` / `--md-s: #F4E9DC`
- `--ok: #086B43` / `--ok-s: #DFEFE6`

### Modo oscuro (`.dark`) — se conserva la base calibrada
- `--bg: #0D1117`, `--sf: #151B23`, `--sf2: #1C2430`, `--bd: #2E3A48`, `--tx: #E6EAF0`, `--tx2: #B4BDC9`, `--tx3: #929CAA`, `--acc: #5BB8DC`, `--on-acc: #0B1015`.

## 3. Controles, scrollbars y transiciones

- **Controles booleanos:** prohibido usar `<input type="checkbox">` nativo sin estilizar. Usar switch accesible (`role="switch"`, `aria-checked`, pista `var(--sf2)`/`var(--acc)`, perilla con transición suave y `:focus-visible`).
- **Scrollbars:** estilizar `scrollbar-color` y `::-webkit-scrollbar` con `var(--bd)` y `var(--sf)` en ambos temas; el Tablero Kanban debe encajar en 4 columnas limpias en desktop (`>= 1024px`) sin provocar scroll horizontal innecesario.
- **Transiciones entre vistas:** transición sutil (`fade + translateY(4px)`, `180ms ease-out`) en el contenedor principal al cambiar de ruta, desactivada automáticamente bajo `@media (prefers-reduced-motion: reduce)`.
- **Formularios (`Perfil`):** toda etiqueta debe estar en lenguaje humano en español, todo campo editable debe incluir un `placeholder` de ejemplo realista y el aviso `"Revisa estos datos"` debe mapear cada clave técnica (`contact.location`, `summary`, etc.) a su nombre en español con acción de enfoque/scroll.

## 4. Plantilla editorial ATS para regeneración de CV en PDF (`#57`)

- **Regla BR-01:** solo usa datos reales del perfil estructurado y sugerencias confirmadas por el usuario; nunca inventa métricas ni puestos.
- **Estructura editorial:**
  - Encabezado: Nombre en serif negrita + rol objetivo en itálica en la misma línea, seguido de barra de contacto en 2 columnas con iconos monocromos inline SVG.
  - Secciones con título serif negrita + línea divisoria horizontal sólida (`1.5px`): `Perfil`, `Experiencia`, `Educación`, `Habilidades`, `Idiomas`, `Certificaciones`, `Proyectos`.
  - Experiencia y Educación: columna izquierda de fechas (`~18%`) + columna derecha con puesto/título en negrita, institución en itálica y viñetas limpias.
  - Habilidades / Idiomas / Certificaciones: cuadrícula limpia de 2 columnas sin cajas pesadas ni sidebars.
  - Salida PDF con texto seleccionable (apto para parsers ATS), tamaño Carta/A4 y control de saltos de página (`break-inside: avoid`).

## 5. Interacción táctil, Onboarding y compuerta de calidad UI (`#60`, `#61`)

- **Estándar hover/active:** todo `<button>` y control clicable usa `transition-all duration-150` (o `transition-colors duration-150`), un estado `hover:` visible y, si es botón de acción, `active:scale-[0.98]` (`disabled:active:scale-100`). Respeta `prefers-reduced-motion`.
- **Botones de cierre (modales, drawer):** hover destructivo rojo (`hover:bg-sev-high-soft hover:text-sev-high hover:border-sev-high/40`; en el botón textual `Cerrar` de exportación, `hover:bg-sev-high hover:text-white hover:border-sev-high`) con `active:scale-[0.95]`.
- **Onboarding en 2 columnas (`>= 1024px`):** panel visual izquierdo (`OnboardingArt`: brújula editorial + curvas topográficas + ruta Perfil → Revisión ATS → Radar → Tablero, solo con variables CSS `--acc`, `--sf`, `--bd`, etc., sin imágenes externas) con riel de 4 pasos; columna derecha con progreso y tarjeta. Cada paso entra con `.rumbo-step-enter` (`200ms ease-out`, desactivada con reduced-motion).
- **Checkboxes estilizados:** `<input type="checkbox" className="sr-only peer">` dentro de una tarjeta `<label>` con indicador visual 20×20 y anillo de foco (`peer-focus-visible`). Nunca checkbox nativo visible.
- **Compuerta obligatoria `apps/web/test/uiQuality.test.ts`:** recorre `apps/web/src/**/*.tsx` y falla si hay checkbox sin `sr-only`, `<button` sin `hover:` o `transition` en su `className`, o copy prohibido (`Revisión adversarial`, `pokemon-battle`).
