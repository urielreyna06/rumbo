---
name: rumbo-git
description: Use when creating branches, commits, or PRs in Rumbo to enforce PRD §7.3 Conventional Commits, branch naming, and human vs agent authorship trailers.
---

# Rumbo Git Conventions (PRD §7.3)

- **Branches:** `main` is protected; use `feat/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<slug>`, `docs/<slug>`.
- **Commits:** Conventional Commits (`feat(api): ...`, `test(scoring): ...`, `docs(specs): ...`).
- **Agent authorship trailers (required on agent commits):**
  ```text
  Agent: <rol>
  Co-Authored-By: <Agente / Modelo> <noreply@...>
  ```
- **Human commits:** omit the `Agent:` trailer.
- **No agent merges to `main`:** the project director reviews and merges every PR after CI is green.
- **Tags:** `v0.1.0` per milestone, `v1.0.0` at release freeze; update `CHANGELOG.md` on each tag.
