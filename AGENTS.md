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

## Milestone evidence

Before each significant milestone read the [vision](docs/product-vision.md), [experience](docs/product-experience.md), [prototype brief](docs/prototype-brief.md), PRD, [architecture](docs/architecture/architecture.md) and relevant evidence. Respect owner-approved decisions and preserve their rationale and alternatives. Ask for an owner summary when a relevant ChatGPT exchange is inaccessible.

Create a dated [session report](evidence/sessions/README.md) per significant milestone. Capture available model, effort, token counters, invoked tools and demonstrated capabilities from records. Use “Not available in source records” for missing fields. Never fabricate evidence. Separate reported results from checks you ran and independently verified CI. Update the eight-stage [index](evidence/lifecycle/README.md) and [pack plan](docs/evidence-pack-plan.md), including hashes. Link requirement → decision → session → commit/PR → test → review where applicable.

Keep public evidence limited to sanitized prompts, selected outputs, decisions, milestones, tests and verifiable history. Cite the source and date of each record. Use stable labels such as CODEX-SESSION-001 and publish only verified model, effort and aggregate usage. Keep source logs, identifiers, message fingerprints, exact timestamps and machine paths in the private source archive. Check every outgoing commit before pushing.
