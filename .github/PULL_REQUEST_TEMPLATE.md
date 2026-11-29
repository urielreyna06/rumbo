<!-- Plantilla de PR de Rumbo (PRD §7.3). Borra lo que no aplique, no dejes casillas sin pensar. -->

## Resumen

<!-- Qué cambia y por qué, en 2-4 líneas. Enlaza el issue: Closes #__ -->

## Requisitos cubiertos (PRD §4 y §5)

<!-- IDs exactos, p. ej. RF-06, RF-09, RNF-10. Si no cubre ninguno, explica por qué (chore/docs). -->

- [ ] RF-__:
- [ ] RNF-__:
- Reglas de negocio afectadas (BR-__): ninguna / <!-- cuáles y cómo se respetan -->

## Pruebas ejecutadas

<!-- Pega el comando y el resultado real. CI en verde es requisito para merge (RNF-11). -->

- [ ] `bun test` / `bun test --coverage` —
- [ ] `bun run typecheck` —
- [ ] `pytest` (crawler) —
- [ ] Playwright / evals de IA —
- [ ] Prueba manual (describe pasos y resultado):

## AI Development Log (PRD §7.4)

- [ ] Entrada agregada en `specs/ai-log.md` (fecha, agente, modelo, issue/PR, tarea, resumen del prompt, resultado, correcciones humanas, lecciones)
- [ ] No aplica (cambio 100 % humano sin participación de agente) — motivo:

## Autoría (PRD §7.3)

<!-- Marca una y que coincida con la etiqueta del PR y los trailers de los commits. -->

- [ ] `by:human` — sin trailer de agente
- [ ] `by:agent` — commits con `Co-Authored-By:` del agente y trailer `Agent: <rol>`

Rol del agente (si aplica): Producto / UX-UI / Arquitecto / Desarrollador / Revisor / QA / DevOps y documentación

## Checklist

- [ ] Rama `feat/<issue>-<slug>` / `fix/…` / `chore/…` / `docs/…` y Conventional Commits
- [ ] Sin secretos ni `.env`; sin contenido de CV en logs (RNF-06, RNF-07)
- [ ] `CHANGELOG.md` actualizado si el cambio es visible para el usuario o cierra un módulo
- [ ] Specs actualizadas si cambió el contrato (`specs/api.md`, `specs/data-model.md`, `specs/business-rules.md`)
- [ ] Aprobación humana antes del merge — ningún agente hace merge
