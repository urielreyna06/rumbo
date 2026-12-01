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

### Fallback si `ANTHROPIC_API_KEY` no está configurada (RNF-05)

Si la clave de Anthropic no está en `.env`, Rumbo sigue funcionando: el puntaje ATS orientativo, la compatibilidad con vacantes y el Tablero Kanban operan igual, porque son reglas en código. Solo fallan la extracción automática del perfil y la revisión adversarial con IA.

Qué decir si pasa en vivo: «Sin la clave de IA, el sistema degrada según RNF-05: seguimos con el puntaje por reglas, la compatibilidad y el tablero, y mostramos el perfil de ejemplo precargado para no detener la demo».

Plan B concreto: cargar el perfil de ejemplo de Daniela Ríos desde la propia interfaz, saltar a Evaluación para mostrar el puntaje y continuar en Radar y Tablero con normalidad.

## Recorrido paso a paso (5 a 7 minutos)

### 0:00–0:40 · Apertura

Decir: «Rumbo es un copiloto de postulación para personas en Panamá. Reúne en un solo lugar lo que hoy está repartido entre el CV, varios portales de empleo y una hoja de cálculo: saber qué tan listo está tu CV, qué cambiar exactamente, a qué vacantes postular y en qué estado quedó cada postulación. Dos ideas guían todo el diseño: el puntaje es orientativo y lo calcula un motor de reglas, no la IA; y Rumbo nunca postula en nombre de la persona».

### 0:40–1:30 · Pantalla 1: Inicio (subir el CV)

1. En Inicio, subir `evals/demo-cv-daniela-rios.pdf`.
2. Mostrar que el sistema acepta solo PDF con texto seleccionable, de hasta 5 MB y 4 páginas.
3. Señalar el mensaje de procesamiento mientras se extrae el texto del documento.

Decir: «Todo empieza con el CV real de la persona. Nada se inventa: el sistema trabaja sobre el texto que está en este PDF».

### 1:30–2:20 · Pantalla 2: Perfil (perfil estructurado y revisión de baja confianza)

1. Mostrar el perfil estructurado que se generó: contacto, resumen, experiencia, educación, habilidades e idiomas.
2. Ir a los campos marcados con baja confianza y mostrar que quedan pendientes de confirmación.
3. Editar o confirmar un campo en vivo para dejar claro que la persona manda sobre sus datos.

Decir: «La IA extrae y organiza, pero lo que no puede leer con confianza no lo da por hecho: lo marca para que la persona lo revise. El perfil es editable antes de seguir».

### 2:20–3:40 · Pantalla 3: Evaluación (puntaje, citas y guardado)

1. Mostrar el puntaje ATS con la etiqueta «orientativo» y el desglose por categorías.
2. Abrir la revisión adversarial y mostrar que cada hallazgo cita textualmente una línea del CV.
3. Mostrar el guardado de `[corchetes]`: si un texto sugerido contiene marcadores como `[empresa]` o `[logro]`, el sistema lo destaca y bloquea el guardado hasta reemplazarlo por datos reales.
4. Aplicar una mejora del plan, guardar y mostrar el antes y el después: puntaje anterior, puntaje nuevo y la nueva versión registrada en el historial.

Decir: «El número no lo inventa la IA: sale de reglas fijas con pesos publicados. La IA solo señala problemas, y cada señalamiento trae la cita exacta del CV; si la cita no existe en el documento, el backend descarta el hallazgo. Y ningún cambio se guarda sin una acción explícita de la persona: al guardar, el puntaje se recalcula y queda una versión nueva para comparar».

### 3:40–4:50 · Pantalla 4: Radar (vacantes de Panamá)

1. Ejecutar la búsqueda de vacantes de Panamá y esperar los resultados.
2. Abrir el detalle de compatibilidad de la primera vacante: puntaje 0–100 y su desglose (habilidades, similitud, ubicación y experiencia), con coincidencias y brechas.
3. Recorrer la lista y dejar explícito lo que no aparece: no hay botón «Postular».

Decir: «El Radar ordena las vacantes por compatibilidad con este CV y explica el porqué de cada puntaje. Fíjense en lo que no hay: ningún botón dice Postular. Rumbo recomienda y explica, pero postular es siempre una decisión y una acción de la persona, fuera del sistema (BR-06)».

### 4:50–5:50 · Pantalla 5: Tablero (Kanban de 4 columnas)

1. Enviar una vacante del Radar al Tablero.
2. Mover la tarjeta por las 4 columnas: Por aplicar → Aplicada → Entrevista → Descartada (o de vuelta, según el caso).
3. Agregar una nota breve en la tarjeta y mostrar el historial de estados.

Decir: «El seguimiento deja de vivir en una hoja de cálculo: cada postulación es una tarjeta que avanza por las 4 columnas, con notas e historial de cambios. Esto es exactamente lo que verifica la prueba automática de punta a punta del objetivo O5».

### 5:50–6:40 · Pantalla 6: Ajustes (salud, costos y borrado)

1. Mostrar el estado de `/health` de los servicios (API, base de datos, MCP y crawler).
2. Mostrar el medidor de costo de IA acumulado frente al límite de USD 5 del proyecto.
3. Mostrar la opción de borrado total de datos y explicar que elimina CV, evaluaciones y postulaciones de la cuenta local.

Decir: «En Ajustes se ve la operación del sistema: la salud de cada servicio, cuánto ha costado la IA hasta ahora contra el presupuesto de 5 dólares, y el control de los datos de la persona, incluido el borrado completo».

### 6:40–7:00 · Cierre

Decir: «En resumen: Rumbo convierte un CV a ciegas en un proceso con evidencia. Puntaje orientativo calculado por reglas, hallazgos que citan el propio CV, vacantes de Panamá ordenadas por compatibilidad explicada y un tablero para no perder ninguna postulación, sin postular nunca por la persona. Los resultados medidos están en el README, en la tabla de objetivos O1 a O6. Gracias; quedamos atentos a sus preguntas».

## Preguntas esperadas del profesor

### 1. ¿Por qué el puntaje ATS no lo da la IA? (BR-05, puntaje determinista)

Respuesta: «Porque un número que decide sobre un CV tiene que ser reproducible y auditable. El puntaje ATS y el de compatibilidad los calcula un motor de reglas en código (BR-05): mismas entradas, mismo resultado, siempre. La IA hace lo que hace bien —extraer el perfil, encontrar problemas y explicar—, pero nunca inventa el número. Eso además permite probarlo sin costo: la suite `bun run evals` verifica los objetivos O1, O2 y O3 sin llamar a ningún modelo».

### 2. ¿Cómo evitan que la IA invente recomendaciones? (BR-01, filtro de citas textuales)

Respuesta: «Cada hallazgo de la revisión adversarial debe citar textualmente una línea del CV (BR-01). El backend comprueba que esa cita exista en el texto extraído; si no está, el hallazgo se descarta y nunca llega a la pantalla. En la medición del objetivo O2, el 100 % de las citas válidas se conservaron y el 100 % de las citas inventadas fueron rechazadas. Sumado al guardado de `[corchetes]`, la persona nunca guarda un texto con marcadores sin rellenar».

### 3. ¿Cómo trabajaron con varios agentes de IA sin perder el control? (O6, flujo multiagente)

Respuesta: «El proceso sigue el PRD §7.2 y §7.3: siete roles con salida definida (Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA y DevOps y documentación), un issue y una rama por tarea, y commits con los trailers `Agent: <rol>` y `Co-Authored-By:` para que la autoría sea identificable en Git. Ningún agente hace merge: Uriel aprueba cada PR y fusiona. El Revisor siempre trabaja en una sesión distinta de la del autor, y esa revisión cruzada encontró errores reales —por ejemplo, el cooldown de BR-08 y el respeto de `robots.txt` con fallo cerrado en el crawler— que las sesiones de autoría no habían visto. Todo quedó registrado sesión por sesión en `specs/ai-log.md`, que es la evidencia del objetivo O6».
