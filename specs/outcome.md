# Rumbo — Problema a resolver

**Proyecto final · Tópicos Especiales II (1GS-241) · II semestre 2026**
Universidad Tecnológica de Panamá · Facultad de Ingeniería de Sistemas Computacionales

---

## 1. Planteamiento del problema

Buscar empleo en Panamá obliga a trabajar con tres herramientas que no se hablan entre sí: el CV en un procesador de texto, varios portales de vacantes y una hoja de cálculo (o la memoria) para dar seguimiento a cada postulación. Esa dispersión tiene tres consecuencias:

1. **El CV se envía sin saber si pasará el primer filtro.** Muchas empresas usan sistemas de seguimiento de candidatos (ATS) que leen y filtran el CV antes de que lo vea una persona. Quien postula no recibe ninguna señal de por qué fue descartado ni qué debería cambiar.
2. **La retroalimentación disponible es genérica.** Las guías y las herramientas de "revisión de CV" dan consejos que valen para cualquier documento ("usa verbos de acción", "cuantifica logros") sin señalar en qué línea del CV propio está el problema.
3. **No hay relación entre el CV y las vacantes.** La persona revisa decenas de anuncios sin saber cuáles encajan con su perfil, qué habilidades le faltan para cada uno y en qué estado quedó cada postulación.

El resultado es un proceso lento y a ciegas: se envían muchos CV iguales, se recibe poca respuesta y no se aprende nada de cada intento.

## 2. Contexto en Panamá

- Según la Encuesta de Mercado Laboral del INEC (septiembre 2025), la tasa de desempleo nacional llegó a **10.4 %**, unas **227,302 personas**, frente a 9.7 % en 2024.
- El grupo más afectado es el de **15 a 29 años**, con una tasa de desempleo de **19.9 %**, casi el doble del promedio nacional; en las mujeres jóvenes sube a 25.4 %.
- La medición de agosto 2026 muestra una mejora (desempleo de **8.5 %**), pero la inserción de jóvenes y recién egresados sigue siendo el punto débil del mercado laboral.

Rumbo se enfoca en ese grupo: estudiantes de último año y recién egresados que postulan a sus primeros empleos formales, sobre todo en carreras de software, donde los procesos de selección suelen usar ATS.

## 3. Usuario objetivo

| Aspecto | Descripción |
|---|---|
| Perfil | Persona que busca empleo en Panamá, con un CV en PDF y conocimientos básicos de computación |
| Caso de la demo | Estudiante o recién egresado de una carrera de software (desarrollador junior) |
| Necesidad principal | Saber qué tan preparado está su CV, qué cambiar exactamente y a qué vacantes vale la pena postular |
| Situación actual | Edita el CV a ciegas, revisa portales uno por uno y lleva el seguimiento en una hoja de cálculo o en ningún lado |

## 4. Solución propuesta

**Rumbo** es un copiloto web de postulación de empleo que reúne el ciclo en un solo lugar:

| Módulo | Qué resuelve |
|---|---|
| **Perfil** | Lee el CV en PDF y lo convierte en un perfil estructurado y editable. Marca los datos dudosos para que la persona los confirme. |
| **Evaluación** | Calcula un **puntaje ATS orientativo** (0–100) con reglas fijas en 8 categorías y hace una **revisión adversarial** que cita la línea exacta del CV en cada hallazgo. Propone un plan de mejora; al aplicar un cambio, el puntaje se recalcula y queda una nueva versión. |
| **Radar de vacantes** | Busca vacantes en Panamá y las ordena por **compatibilidad** con el CV (habilidades, similitud, ubicación, experiencia), con 3 coincidencias y hasta 3 brechas por vacante. |
| **Tablero** | Kanban de 4 columnas (Por aplicar, Aplicada, Entrevista, Descartada) con notas e historial de estados por postulación. |

## 5. Qué diferencia a Rumbo

- **Evidencia, no consejos genéricos:** cada hallazgo de la revisión cita una línea que existe en el CV; si la cita no se encuentra en el texto, el hallazgo se descarta automáticamente.
- **Puntaje transparente:** el puntaje ATS y la compatibilidad salen de reglas con pesos publicados; la IA explica los resultados, pero no inventa el número.
- **Progreso medible:** cada cambio aceptado crea una versión del CV con su puntaje, así la persona ve cuánto mejoró.
- **La persona decide:** ningún cambio al CV se guarda sin una acción explícita y Rumbo **nunca postula por la persona**.

## 6. Alcance de la entrega (16 de diciembre de 2026)

**Dentro:** subida y extracción del CV en PDF, perfil editable, puntaje ATS orientativo, revisión adversarial con citas, plan de mejora con recálculo e historial de versiones, crawler de una fuente de vacantes en Panamá con puntaje de compatibilidad, tablero Kanban, servidor MCP, despliegue local con Docker Compose.

**Fuera (trabajo futuro):** adaptación del CV por vacante, CV en inglés, simulador de entrevistas, recordatorios y correos de seguimiento, portafolio público, varias fuentes de vacantes, multiusuario y despliegue público.

**Límites:** solo PDF con texto seleccionable (máximo 5 MB y 4 páginas); una cuenta local; el puntaje es orientativo y no representa a ningún ATS comercial; presupuesto de IA de hasta USD 5 para todo el desarrollo y la demo.

## 7. Indicadores de éxito

| ID | Objetivo | Meta |
|---|---|---|
| O1 | Extraer el perfil de un CV en PDF | ≥ 90 % de campos correctos en 10 CV de prueba |
| O2 | Evaluar el CV con hallazgos verificables | 100 % de los hallazgos citan una línea existente |
| O3 | Mejorar el CV con el plan propuesto | +15 puntos promedio tras aplicar el plan |
| O4 | Encontrar vacantes compatibles en Panamá | ≥ 20 vacantes reales por búsqueda; ≥ 6 de las 10 primeras relevantes |
| O5 | Dar seguimiento a postulaciones | Una tarjeta recorre las 4 columnas (prueba E2E) |
| O6 | Demostrar el proceso multiagente | 7 agentes con rol definido; ≥ 50 % de los PRs con participación de agente |

## Referencias

- Instituto Nacional de Estadística y Censo (INEC). (2026). *Encuesta de Mercado Laboral, septiembre 2025: comentario de resultados*. https://www.inec.gob.pa
- La Prensa. (2026). *Al menos 113 mil jóvenes no tienen empleo formal en Panamá*. https://www.prensa.com/economia/al-menos-113-mil-jovenes-no-tienen-empleo-formal-en-panama/
- Revista E&N / EFE. (2026, 29 de septiembre). *Panamá: desempleo baja a 8,5 % e informalidad laboral al 45,8 % hasta agosto*. https://www.revistaeyn.com/empresasymanagement/panama-desempleo-baja-a-85-e-informalidad-laboral-al-458-hasta-agosto-FI32189158
