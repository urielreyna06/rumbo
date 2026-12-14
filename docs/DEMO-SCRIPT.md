# Guion de demo — Rumbo

Defensa final de Tópicos Especiales II (1GS-241), Universidad Tecnológica de Panamá.
Fecha: 16 de diciembre de 2026. Duración total: 5 a 7 minutos.

Caso de la demo: Daniela Ríos, estudiante o recién egresada de software en Panamá, con su CV en `evals/demo-cv-daniela-rios.pdf`.

## Checklist antes de la demo

Hacer esto 15 minutos antes de empezar. No improvisar con el stack apagado.

- [ ] Clonar o actualizar el repositorio y ubicarse en la rama o commit de la entrega.
- [ ] Copiar `.env.example` a `.env` si aún no existe. `.env` nunca se sube al repositorio (RNF-06).
- [ ] Levantar todo el sistema:

  ```bash
  docker compose up --build -d
  ```

- [ ] Esperar a que los 5 servicios estén arriba (`db`, `crawler`, `mcp`, `api`, `web`) y abrir `http://localhost:8080`.
- [ ] Confirmar que la pantalla Inicio carga sin errores y que Ajustes muestra `/health` en verde.
- [ ] Tener a mano el archivo `evals/demo-cv-daniela-rios.pdf` en una carpeta fácil de encontrar.
- [ ] Dejar abiertas en pestañas separadas: la app en `http://localhost:8080`, este guion y, si hace falta, la terminal con `docker compose ps`.
- [ ] Cerrar notificaciones y programas que no se usen. Subir el brillo y el zoom del navegador a 110 %.
- [ ] Recordar que esta demo usa vacantes de ejemplo (fixture), por decisión del director. Los adaptadores en vivo existen en el sistema, pero no se usan en esta demo: no decir que se consultaron APIs reales.
- [ ] Antes de la primera búsqueda, el Radar puede estar vacío. Pulsar **Buscar vacantes** una sola vez y esperar 1 minuto antes de repetirla.
- [ ] Tras guardar el CV, esperar a que termine la evaluación antes de navegar a otra pantalla.

### Checklist manual breve (RUM-4)

Antes de ensayar, revisa en pantalla el nombre del CV activo, su versión y las tarjetas del tablero. Si hay datos personales o de pruebas anteriores, consérvalos. Haz los pasos que guardan cambios en un entorno de demostración separado.

- [ ] Inicio: subir el PDF y confirmar que se procesa sin errores.
- [ ] Perfil: confirmar o editar un campo y ver la versión en inglés.
- [ ] Evaluación: esperar a que termine, aplicar una mejora y guardar. El puntaje orientativo puede quedar igual tras aplicar la mejora; es normal.
- [ ] Radar: una sola búsqueda (con vacantes de ejemplo), esperar 1 minuto antes de repetir y abrir el detalle de compatibilidad.
- [ ] Tablero: enviar una vacante, moverla de columna y generar un seguimiento.
- [ ] Ajustes: `/health` en verde.
- [ ] **Pendiente de prueba personal por el director.** Registrar fecha, resultado y cualquier fallo al terminar.

### Fallback si no hay clave de IA configurada (RNF-05, HU-01)

Si no hay clave de IA en `.env` (Anthropic, DeepSeek, Gemini, Groq, OpenRouter, OpenAI ni Ollama local), Rumbo sigue funcionando al 100 % para esta demo: desde `v1.1.0` el fallback determinista (RNF-05, HU-01) extrae un perfil editable y genera 3–8 hallazgos con citas literales verificadas desde el propio PDF, sin llamar a ningún modelo. El puntaje ATS orientativo, la compatibilidad con vacantes y el Tablero Kanban también operan igual, porque son reglas en código.

Qué decir si pasa en vivo: «Sin la clave de IA, el sistema degrada según RNF-05 y HU-01: el fallback determinista extrae el perfil y la revisión desde este mismo PDF, seguimos con el puntaje por reglas, la compatibilidad y el tablero, y la demo no se detiene».

Plan B concreto: subir igual `evals/demo-cv-daniela-rios.pdf`, confirmar el perfil extraído por el fallback y continuar en Evaluación, Radar y Tablero con normalidad.

## Recorrido paso a paso (5 a 7 minutos)

### 0:00–0:40 · Apertura

Decir: «Rumbo es un copiloto de postulación para personas en Panamá. Reúne en un solo lugar lo que hoy está repartido entre el CV, varios portales de empleo y una hoja de cálculo: saber qué tan listo está tu CV, qué cambiar exactamente, a qué vacantes postular y en qué estado quedó cada postulación. Dos ideas guían todo el diseño: el puntaje es orientativo y lo calcula un motor de reglas, no la IA; y Rumbo nunca postula en nombre de la persona».

### 0:40–1:30 · Pantalla 1: Inicio (subir el CV y aviso de seguimientos)

1. En Inicio, subir `evals/demo-cv-daniela-rios.pdf`.
2. Mostrar que el sistema acepta solo PDF con texto seleccionable, de hasta 5 MB y 4 páginas.
3. Señalar el mensaje de procesamiento mientras se extrae el texto del documento. Aclarar que funciona al 100 % incluso sin `ANTHROPIC_API_KEY`, gracias al fallback determinista (RNF-05, HU-01).
4. Si hay seguimientos pendientes, señalar el aviso de seguimientos pendientes en Inicio (HU-08); no abrirlo todavía, se retoma en el Tablero.

Decir: «Todo empieza con el CV real de la persona. Nada se inventa: el sistema trabaja sobre el texto que está en este PDF, y si no hay clave de IA, el fallback determinista hace la misma extracción sin detener la demo. Inicio también avisa si quedó un seguimiento pendiente».

### 1:30–2:20 · Pantalla 2: Perfil (perfil estructurado, EN y exportación offline)

1. Mostrar el perfil estructurado que se generó: contacto, resumen, experiencia, educación, habilidades e idiomas.
2. Ir a los campos marcados con baja confianza y mostrar que quedan pendientes de confirmación.
3. Editar o confirmar un campo en vivo para dejar claro que la persona manda sobre sus datos.
4. Pulsar **«Versión en inglés (EN)»** (HU-06) y mostrar la versión traducida sin sobrescribir el CV en español, preservando fechas y empresas.
5. Pulsar **«Imprimir / PDF»** y **«Portafolio HTML»** (HU-09): el portafolio es un HTML autocontenido 100 % offline, sin llamadas externas.

Decir: «La IA extrae y organiza, pero lo que no puede leer con confianza no lo da por hecho: lo marca para que la persona lo revise. El perfil es editable antes de seguir, se puede generar su versión en inglés sin perder el original, e imprimirlo o exportarlo como portafolio HTML que abre sin conexión».

### 2:20–3:40 · Pantalla 3: Evaluación (puntaje, citas, guardado y `VersionDiff`)

1. Mostrar el puntaje ATS con la etiqueta «orientativo» y el desglose por categorías.
2. Abrir la revisión adversarial y mostrar los hallazgos que aparezcan (RF-08 admite de 3 a 12; no prometer una cantidad), cada uno citando textualmente una línea literal del CV.
3. Mostrar el guardado de `[corchetes]`: si un texto sugerido contiene marcadores como `[empresa]` o `[logro]`, el sistema lo destaca y bloquea el guardado hasta reemplazarlo por datos reales (BR-02).
4. Aplicar una mejora del plan, guardar y mostrar el antes y el después: puntaje anterior, puntaje nuevo y la nueva versión registrada en el historial. El puntaje orientativo puede quedar igual al aplicar la mejora; no prometer que suba ni un valor concreto.
5. Abrir el comparador visual **`VersionDiff` (`v1 → v2`)** (HU-03) y recorrer línea a línea qué cambió entre versiones.

Decir: «El número no lo inventa la IA: sale de reglas fijas con pesos publicados y siempre se etiqueta “orientativo”. La IA solo señala problemas, y cada señalamiento trae la cita exacta del CV; si la cita no existe en el documento, el backend descarta el hallazgo. Y ningún cambio se guarda sin una acción explícita de la persona: al guardar, el puntaje se recalcula, queda una versión nueva y `VersionDiff` muestra el `v1 → v2` línea a línea».

### 3:40–4:50 · Pantalla 4: Radar (vacantes de ejemplo, adaptar CV y búsqueda programada)

1. Pulsar **Buscar vacantes** una sola vez y esperar los resultados. El Radar puede estar vacío antes de la primera búsqueda. Esperar al menos un minuto antes de repetirla. Esta demo usa vacantes de ejemplo (fixture); los adaptadores públicos en vivo (`Remotive`/`Arbeitnow`/`multi`, HU-04) forman parte del sistema, pero no se usan aquí. Dato histórico O4 (medición aparte, no es lo que se verá en pantalla): 20 vacantes en 3.08 s con adaptadores en vivo, documentado en `docs/O4-CRAWL-REPORT.md`.
2. Abrir el detalle de compatibilidad de la primera vacante: puntaje 0–100 y su desglose (habilidades, similitud, ubicación y experiencia), con coincidencias y brechas.
3. Pulsar **«Adaptar CV a esta vacante»** (HU-05) y mostrar la propuesta adaptada respetando BR-01/BR-02: citas verificadas y bloqueo de `[corchetes]` hasta reemplazarlos por datos reales; nada se guarda sin acción explícita.
4. Mostrar el toggle opt-in de búsquedas programadas cada 24 h (HU-10), desactivado por defecto.
5. Recorrer la lista y dejar explícito lo que no aparece: hay cero botones «Postular».

Decir: «En esta demo el Radar trabaja con vacantes de ejemplo y las ordena por compatibilidad explicada con este CV. Rumbo también tiene adaptadores públicos en vivo, que no estamos usando ahora; su medición histórica, aparte de lo que ven en pantalla, está en `docs/O4-CRAWL-REPORT.md`. Desde ahí puedo adaptar el CV a una vacante sin inventar datos: rigen BR-01, BR-02 y los `[corchetes]`, y puedo optar por repetir la búsqueda cada 24 horas. Fíjense en lo que no hay: cero botones dicen Postular. Rumbo recomienda y explica, pero postular es siempre una decisión y una acción de la persona, fuera del sistema (BR-06)».

### 4:50–5:50 · Pantalla 5: Tablero (Kanban, entrevista y seguimientos)

1. Enviar una vacante del Radar al Tablero.
2. Arrastrar y soltar la tarjeta con `@dnd-kit/core` (HU-02/RF-25) por las 4 columnas: Por aplicar → Aplicada → Entrevista → Descartada (o de vuelta, según el caso). Señalar que los botones accesibles por teclado siguen funcionando junto al arrastre.
3. Agregar una nota breve en la tarjeta y mostrar el historial de estados.
4. Pulsar **«Practicar entrevista»** (HU-07) y mostrar el simulador ES/EN con evaluación STAR de las respuestas.
5. Generar un borrador de seguimiento copiable (HU-08) y pegarlo fuera del sistema; aclarar que no hay auto-envío (BR-06) y que ese pendiente es el que avisa Inicio.

Decir: «El seguimiento deja de vivir en una hoja de cálculo: cada postulación es una tarjeta que se arrastra con `@dnd-kit/core` sin perder los botones accesibles, con notas e historial. Desde la tarjeta practico la entrevista en español o inglés con evaluación STAR, y preparo un seguimiento copiable que envío yo, nunca el sistema. Esto es lo que verifica la prueba automática de punta a punta del objetivo O5».

### 5:50–6:40 · Pantalla 6: Ajustes (salud real, costos y borrado)

1. Mostrar el ping real en `GET /api/v1/health` (HU-03) con el estado de los servicios (API, base de datos, MCP y crawler).
2. Mostrar el medidor de costo de IA acumulado (`ai_call`) frente al límite de USD 5 del proyecto.
3. Mostrar la opción de borrado total de datos **sin activarla** y explicar que elimina CV, evaluaciones y postulaciones de la cuenta local.

Decir: «En Ajustes se ve la operación del sistema: un ping real a `GET /api/v1/health`, cuánto ha costado la IA hasta ahora contra el presupuesto de 5 dólares registrado en `ai_call`, y el control de los datos de la persona, incluido el borrado completo».

### 6:40–7:00 · Cierre

Decir: «En resumen: Rumbo convierte un CV a ciegas en un proceso con evidencia. Puntaje orientativo calculado por reglas, hallazgos que citan el propio CV, comparación `v1 → v2`, vacantes (de ejemplo en esta demo) ordenadas por compatibilidad explicada, CV adaptable e inglés, práctica de entrevista y un tablero para no perder ninguna postulación, sin postular nunca por la persona. Los resultados medidos de `v1.2.5` están en el README, en la tabla de objetivos O1 a O6. Gracias; quedamos atentos a sus preguntas».

## Referencia histórica de QA (no describe lo que verá el usuario)

QA automatizado anterior sobre `32b2fa7`: 21 vacantes fixture, ATS 62 en v1 y v2, compatibilidad máxima 31, y 6 y 8 citas válidas. Es una medición pasada; no usarla como cifra esperada en pantalla ni mezclarla con el dato histórico O4 de adaptadores en vivo.

## Preguntas esperadas del profesor

### 1. ¿Por qué el puntaje ATS no lo da la IA? (BR-05, puntaje determinista)

Respuesta: «Porque un número que decide sobre un CV tiene que ser reproducible y auditable. El puntaje ATS y el de compatibilidad los calcula un motor de reglas en código (BR-05): mismas entradas, mismo resultado, siempre. La IA hace lo que hace bien —extraer el perfil, encontrar problemas y explicar—, pero nunca inventa el número. Eso además permite probarlo sin costo: la suite `bun run evals` verifica los objetivos O1, O2 y O3 sin llamar a ningún modelo».

### 2. ¿Cómo evitan que la IA invente recomendaciones? (BR-01, filtro de citas textuales)

Respuesta: «Cada hallazgo de la revisión adversarial debe citar textualmente una línea del CV (BR-01). El backend comprueba que esa cita exista en el texto extraído; si no está, el hallazgo se descarta y nunca llega a la pantalla. En la medición del objetivo O2, el 100 % de las citas válidas se conservaron y el 100 % de las citas inventadas fueron rechazadas. Sumado al guardado de `[corchetes]`, la persona nunca guarda un texto con marcadores sin rellenar».

### 3. ¿Cómo trabajaron con varios agentes de IA sin perder el control? (O6, flujo multiagente)

Respuesta: «El proceso sigue el PRD §7.2 y §7.3: siete roles con salida definida (Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA y DevOps y documentación), un issue y una rama por tarea, y commits con los trailers `Agent: <rol>` y `Co-Authored-By:` para que la autoría sea identificable en Git. Ningún agente hace merge: Uriel aprueba cada PR y fusiona. El Revisor siempre trabaja en una sesión distinta de la del autor, y esa revisión cruzada encontró errores reales —por ejemplo, el cooldown de BR-08 y el respeto de `robots.txt` con fallo cerrado en el crawler— que las sesiones de autoría no habían visto. Todo quedó registrado sesión por sesión en `specs/ai-log.md`, que es la evidencia del objetivo O6».
