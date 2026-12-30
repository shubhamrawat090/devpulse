# Codex Evidence Pack · lifecycle index

Link only completed work as evidence. A planned check does not count as a result. One session can support several stages if it identifies the actual work for each.

| Stage | Evidence so far | What to add |
|---|---|---|
| Understand | [Vision](../../docs/product-vision.md), [kickoff](../sessions/2026-12-28-kickoff.md) | User observations and refinements |
| Plan | [Approved PRD](../../docs/PRD.md), [roadmap](../../docs/roadmap.md), [decisions](../../docs/decision-log.md), [approved architecture](../../docs/architecture/architecture.md) | Feasibility checks |
| Build | [Foundation checkpoint](../sessions/2026-12-30-foundation.md) | Reviewed commit and subsequent slices |
| Test | [Local unit, migration and production checks](../sessions/2026-12-30-foundation.md) | Hosted CI and browser checks |
| Review | [Owner and mentor PRD approval, 2026-12-28](../../docs/decision-log.md), [architecture approval, 2026-12-30](../reviews/2026-12-30-architecture.md) | Human and Codex findings, resolutions and residual risks |
| Document | [README](../../README.md), [agent guidance](../../AGENTS.md) | Setup, user and operational guides |
| Ship | Pending | Release reference, environment and smoke results |
| Automate | [CI workflow](../../.github/workflows/ci.yml) configured locally | First hosted run link |

For each milestone, link the requirement → decision → [session](../sessions/README.md) → commit or PR → [test report](../test-reports/README.md) → [review](../reviews/README.md) → release. Add [screenshots](../screenshots/README.md) where they clarify behavior. Keep discovery discussions separate from Codex execution.
