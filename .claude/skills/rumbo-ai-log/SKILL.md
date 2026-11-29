---
name: rumbo-ai-log
description: Use at the end of every agent session in Rumbo to append a structured entry to specs/ai-log.md per PRD §7.4.
---

# Rumbo AI Development Log (PRD §7.4)

Append one entry per agent session to `specs/ai-log.md` with these required fields:
- **Fecha:** `YYYY-MM-DD`
- **Agente / Rol:** Producto, UX/UI, Arquitecto, Desarrollador, Revisor, QA o DevOps
- **Modelo / Herramienta:** nombre exacto (Claude, Codex, Muse Code, Antigravity)
- **Issue / PR / Rama:** referencia exacta
- **Tarea:** resumen en 1 línea
- **Resumen del prompt:** qué se le pidió y qué restricciones tenía
- **Resultado:** archivos creados/modificados y verificación (`bun test`, `pytest`, etc.)
- **Correcciones humanas:** qué ajustó el director (o "Ninguna")
- **Lecciones:** 1–2 aprendizajes concretos
