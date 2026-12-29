# Working on DevPulse

Read [README](README.md), the [PRD](docs/PRD.md), [principles](docs/product-principles.md), [decision log](docs/decision-log.md), [roadmap](docs/roadmap.md) and relevant evidence before major work. Inspect repository state and preserve unrelated changes.

## Approval gate

Until both the owner and technical mentor approve the PRD and architecture, limit work to discovery, planning, reviews and documentation. Record each approval with date, revision and evidence. No application scaffolding, dependency installation or implementation before then. Never infer approval from a proposal.

## Working agreement

1. State the user outcome, requirement IDs, approach, affected components and risks. Surface architecture changes and scope changes for review before adopting them.
2. After approval, finish one coherent, testable slice at a time. Keep related outputs consistent with their underlying Progress Story. The dashboard, visual report, public page and exports must not independently contradict its approved content. Respect explicit capture, private defaults, evidence provenance and separate publication consent.
3. Check normal, failure and privacy paths. Use actual repository commands when available. At kickoff, no application test commands exist. Once the application is scaffolded, document the actual test commands and run the relevant checks for each implementation slice. Review diffs and links for documentation changes.
4. Keep secrets, confidential employer code, customer data and private examples out of commits, logs, prompts and evidence. Use synthetic fixtures and inspect screenshots before sharing.
5. Update decisions, product evolution and [evidence](evidence/lifecycle/README.md) as work occurs. Report results, changed files, decisions, checks and outcomes, limitations and the next useful task. Never claim unverified results or invent history.
