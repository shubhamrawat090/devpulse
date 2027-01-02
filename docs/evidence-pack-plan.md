# DevPulse · Build with Codex evidence pack

## Submission checklist

Include the [3C.0C.4 schema record](../evidence/sessions/2027-01-02-execution-schema.md) and [migration tests](../tests/execution/schema.mjs) alongside the CI result below.

Include the [3C.0C.3 PostgreSQL schema proposal](architecture/postgres-execution-store-design.md) and [review record](../evidence/sessions/2027-01-02-postgres-execution-design.md) as design evidence. Keep future migration and race-test results separate.

Include [3C.0C.2 synthetic results](../evidence/sessions/2027-01-02-synthetic-driver.md) as local contract evidence. Keep database concurrency and hosted delivery evidence separate.

Include the [3C.0C.1 design](architecture/durable-execution-design.md) and [session record](../evidence/sessions/2027-01-02-durable-execution-design.md) separately from historical harness results. No executor has been selected.

Include the [3C.0B.6 owner decision](../evidence/reviews/2027-01-02-cloudflare-hosted-deferral.md) with the preceding reviews. Classify the Cloudflare experiment as local synthetic evidence only. Hosted execution was deferred.

Include the [3C.0B.5 trigger permission review](../evidence/reviews/2027-01-02-cloudflare-trigger-permissions.md) as authorization research. It contains no live permission test.

Include the [3C.0B.4 permissions and provisioning plan](../evidence/reviews/2027-01-02-cloudflare-provisioning-plan.md) as static review evidence. Record any future permission checks separately without credentials or account identifiers.

Include the [3C.0B.3 readiness review](../evidence/reviews/2027-01-02-cloudflare-hosted-readiness.md) as planning evidence. Keep baseline CI separate from future hosted results.

Preserve the [3C.0A synthetic execution session report](../evidence/sessions/2027-01-02-synthetic-execution.md), commit `e41d5db` and verified [Foundation run 53258399323](https://github.com/shubhamrawat090/devpulse/actions/runs/53258399323) as PostgreSQL recovery evidence. Preserve the [isolated Cloudflare experiment](../experiments/3c0b-cloudflare-workflows/README.md), [local test report](../experiments/3c0b-cloudflare-workflows/test-report.md) and [private trial runbook](../experiments/3c0b-cloudflare-workflows/hosted-trial-runbook.md) as infrastructure feasibility evidence. Record any future authorized hosted trial separately.

January 1, 2027 · [3B.2C capture and Overview](../evidence/sessions/2027-01-01-capture-workspace.md) covers explicit resource and note capture with synthetic browser evidence.

January 1, 2027 · [3B.2B Learning dashboard](../evidence/sessions/2027-01-01-learning-dashboard.md) includes local checks and synthetic browser screenshots. Keep live authentication and persistence verification separate.

GeeksforGeeks One-Month Challenge, intended submission January 26, 2027. Source is the owner-supplied form requirements in the [checkpoint](../evidence/sessions/2026-12-31-evidence-foundation.md). The live form and supported extensions still need verification.

- Owner enters name, email, Codex account email and confirmed workshop attendance date directly on the form. Keep these private.
- Project title **DevPulse**. Supply the [public GitHub repository](https://github.com/shubhamrawat090/devpulse) with [source](https://github.com/shubhamrawat090/devpulse/tree/main/src), [commits](https://github.com/shubhamrawat090/devpulse/commits/main), [PR history](https://github.com/shubhamrawat090/devpulse/pulls?q=is%3Apr), [AGENTS.md](../AGENTS.md) and [tests](https://github.com/shubhamrawat090/devpulse/tree/main/tests).
- Upload **one supported Codex evidence-pack file, maximum 10 MB** covering development lifecycle, capabilities and models. Confirm the format in the actual form before rendering.
- Provide a live project URL or runnable release link with [setup and reproduction steps](../README.md). Pending. Repository visibility alone cannot close Ship.

## Proposed reading order

For January 2, read the local 3C.0C.4 checks first, then [Foundation run 53303816447](https://github.com/shubhamrawat090/devpulse/actions/runs/53303816447), where both disposable PostgreSQL steps passed. Finish with the [3C.0C.5 readiness assessment and owner-supplied ChatGPT review](../evidence/reviews/2027-01-02-guarded-admission-leasing-readiness.md). The two slices remain proposed work pending policy agreement and implementation approval.

After private capture, include the [workspace shell review](../evidence/sessions/2027-01-01-workspace-shell.md). Distinguish component screenshots from the running application gate.

Use the [eight-stage tracker](../evidence/lifecycle/README.md) as the contents page. Include dated excerpts and commit-pinned links for each transition.

| When | Evidence and change | Open question |
|---|---|---|
| Dec 28–29 | [Vision](product-vision.md), [approved PRD](PRD.md), [D01–D23](decision-log.md). Intentional capture displaced passive tracking. D21 deferred D16 shared AI capacity. | Pilot outcomes |
| Dec 29–30 | [BYOK, Vercel, Netlify and Cloudflare research](research/byok-security-research.md), [architecture AD01–AD08](architecture/architecture.md), [approval](../evidence/reviews/2026-12-30-architecture.md). Manual workflow protects usefulness while hosted AI is disabled. | D24 proposed and unapproved, provider terms and ₹0 feasibility |
| Dec 30–31 | [Foundation](../evidence/sessions/2026-12-30-foundation.md), [Neon Free live evaluation](../evidence/reviews/2026-12-31-neon-feasibility.md). Nineteen reads support connectivity. | Suspend behavior and recovery |
| Dec 31 | [Background experiments](../evidence/reviews/2026-12-31-background-execution-feasibility.md) and [Cloudflare Workflows](../evidence/reviews/2026-12-31-cloudflare-workflows-feasibility.md). Synthetic recovery exercises cannot establish hosted viability. | Hosted execution and CPU limits |
| Dec 31 | [Better Auth and private identity](../evidence/sessions/2026-12-31-milestone-3a.md), fixture cleanup findings and [Actions](https://github.com/shubhamrawat090/devpulse/actions). | Live consent and credential lifecycle |
| Dec 31 onward | [Owner interactions](../evidence/interactions/index.md) → [Workspace and hybrid profile](product-experience.md) → [prototype](prototype-brief.md) → [conditional roadmap](roadmap.md). | Capture, curation, manual storytelling, publication and release checks |

## Attribution and verification

The owner supplied the idea, problem, choices and approvals. ChatGPT assisted brainstorming, strategy, architecture discussion, technical guidance, reviews and documentation planning per owner account. Preserve [summaries and export gaps](../evidence/interactions/README.md) separately from [Codex records](../evidence/sessions/README.md) covering inspection, implementation, tests, debugging, reports and Git operations.

Label each claim with source, date and category: owner report, ChatGPT summary, Codex report, observed tool output, independently checked GitHub or test result, engineering assumption or unresolved item. Include actual test outputs or safe excerpts with commands and environment. Record failures and corrections. Never infer model, effort or usage from prompt recommendations. Missing fields use “Not available in source records”.

## Assembly controls

Maintain the [SHA-256 manifest](../evidence/SHA256SUMS) for tracked evidence and referenced project Markdown using Git blob contents, excluding the manifest itself. Verify against the checkpoint revision, regenerate after changes and include hashes of final selected artifacts. Keep the final upload hash separately. Review redactions, permissions, working links and reproduction from a clean checkout. Compress optional images first, check actual file size against 10 MB and reopen the single file before submission.

## Two evidence layers

**Public evidence.** Use stable labels, sanitized requests, selected outputs, decisions, milestones, test outcomes and verifiable Git history. Link each record to its source, date, attribution and verification status. The public manifest hashes public files only.

**Private source archive.** Preserve the original local session logs, identifiers, detailed counters, timestamps and message fingerprints under owner control. Keep the mapping to public labels private. Before assembling the submission, check the form requirements and owner consent for each proposed excerpt. Never upload the archive wholesale. Inspect every outgoing revision for sensitive data.
