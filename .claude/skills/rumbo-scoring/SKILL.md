---
name: rumbo-scoring
description: Use when implementing, modifying, or testing Rumbo's deterministic ATS scoring engine (Table 4.5), job compatibility engine (Table 4.6), or verbatim citation validator in packages/scoring.
---

# Rumbo Scoring

## Non-Negotiable Rules (BR-03, BR-05, RF-09, RNF-10)
1. **100 % deterministic:** same input MUST always produce the exact same score (never call an LLM to compute numbers).
2. **ATS 8 categories (100 pts):** Legibilidad (15), Secciones estándar (20), Contacto (10), Logros cuantificados (20), Verbos de acción (10), Fechas (10), Habilidades (10), Longitud (5).
   - Bands: `0-49` Bajo · `50-69` Medio · `70-84` Bueno · `85-100` Competitivo.
3. **Job Match 4 components (100 pts):** Cobertura de habilidades (60), Similitud TF-IDF (20), Ubicación Panamá/remoto (10), Experiencia (10).
4. **Verbatim citations (O2):** `validateFindings` MUST discard any finding whose `quote` does not exist in the CV text.
5. **Coverage gate (RNF-10):** `packages/scoring` MUST stay `>= 70%` coverage under `bun test --coverage`.
