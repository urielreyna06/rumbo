# Evals deterministas de Rumbo

Ejecutar desde la raíz: `bun run evals`. La tabla sale por stdout y el proceso devuelve código 1 si falla cualquier umbral. Pruebas: `bun test evals/evals.test.ts`.

Los diez CV de `cvs/` son **sintéticos**, en español y situados en Panamá. Cada JSON contiene texto, perfil esperado, perfil inicial, perfil mejorado, plan concreto y hallazgos de muestra. No se usa un modelo ni se hacen llamadas pagadas.

| Objetivo | Método | Umbral |
| --- | --- | --- |
| O1 | El extractor local lee etiquetas y secciones del `rawText`; compara 12 campos por CV con `expectedProfile` (6 de contacto, resumen, experiencia, educación, habilidades, idiomas y años). | ≥ 90 % de 120 campos |
| O2 | `validateFindings` filtra hallazgos con citas literales del texto. Se comprueba que todos los hallazgos conservados sean reales y que todas las citas inventadas sean descartadas. | 100 % en ambas comprobaciones |
| O3 | `evaluateAts` puntúa `baselineProfile` e `improvedProfile` con el mismo texto y una página; se promedia el delta de los diez CV. `hasUnresolvedPlaceholders` debe ser falso en todos los perfiles mejorados. | ≥ +15 puntos |

Las mejoras solo reformulan información documentada en cada CV: resumen de estudios y tecnologías, viñetas con cifras de la línea «Evidencia del proyecto» y verbos de acción. Esta evaluación offline usa texto ya extraído y un extractor heurístico de formatos etiquetados; **no mide** extracción de PDF, precisión del agente IA ni el efecto de reescribir el PDF completo.
