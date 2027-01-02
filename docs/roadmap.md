# One-month roadmap

Indicative sequencing only. Plan backwards from submission on January 26, 2027. Recheck owner capacity at each gate. The [PRD](PRD.md) defines scope.

## Implementation readiness

The owner and technical mentor approved the [PRD](PRD.md) and [D07–D18](decision-log.md) on 2026-12-28 and refinements D19–D23 on 2026-12-29. The period rules, account model, ingestion scope, learning statuses, AI behavior, publication and deletion rules, budget, template and pilot targets are settled. Pilot results remain pending.

The project owner and technical mentor approved the [architecture](architecture/architecture.md) including AD01–AD08 on 2026-12-30. [Both verdicts and release gates](../evidence/reviews/2026-12-30-architecture.md) are recorded. Implementation was authorized at approval. See the [identity checkpoint](../evidence/sessions/2026-12-31-milestone-3a.md) for subsequent work.

| Artifact | Owner | Technical mentor |
|---|---|---|
| PRD | Approved 2026-12-28 | Approved 2026-12-28 |
| D19–D23 | Approved 2026-12-29 | Approved 2026-12-29 |
| Architecture | Approved 2026-12-30 | Approved 2026-12-30 |

## Open questions, dependencies and failure risks

| Technical question | Dependency or risk | Proposed review or check |
|---|---|---|
| Which free PostgreSQL hosting options are viable? | Storage, connections, inactivity and recovery limits. | Test Neon Free first and Supabase Free second. Verify connections, pooling, quotas, data terms and billing before selection. |
| How can initial imports run in the background for free? | Execution limits and interrupted work. | Compare Vercel Workflows and Netlify Background Functions for durable browser-independent execution, retries and recovery. No always-on owner computer. |
| How will one GitHub App separate sign-in and repository authorization? | Current GitHub requirements for user authorization and installation permissions. | Check platform requirements, DevPulse session creation and isolation of repository grants from identity. |
| How will installation credentials be managed? | Expiration, revocation and disconnection. | Evaluate installation authorization, token generation, refresh, server-side protection and revocation. |
| How will automatic initial imports recover and manual incremental sync reconcile updates? | Pagination, rate limits, retries, duplicates and missed updates. | Evaluate interruption recovery, replay and changes since the last successful sync. |
| How can the extension share web identity securely? | Account mismatch and revoked access. | Review authentication, account switching and isolation. |
| Can browser-local BYOK call Gemini directly? | XSS, provider restrictions and accidental disclosure. | Evaluate local persistence, removal, replacement and request privacy. |
| How will users understand optional BYOK requests? | Provider terms and data handling may change. | Verify applicable Gemini terms, pre-request disclosures and selection preview. Check that user instructions cannot bypass safeguards. |
| How will publication preserve versions? | Private revisions, stale caches and failed replacements. | Evaluate public snapshot storage, stable links, rollback behavior and immediate withdrawal without exposing drafts. |
| How will retention, deletion and unpublishing work? | Cached pages, dependent evidence, backups and logs. | Define retention periods and verify withdrawal, deletion and user retention choices. |
| Can Vercel and supporting free services meet performance needs? | Deployment limits, latency, reliability and possible charges. | Verify current quotas, terms, costs and performance before service selection. Verify competition eligibility and release readiness. |

### Unresolved BYOK and hosting questions

The [BYOK research](research/byok-security-research.md) identifies the following release blockers. Vercel remains the deployment direction under D15. No provider has final infrastructure approval. Keep hosted AI disabled until all release gates are satisfied.

- **Google** — Obtain written clarification on third-party handling of user keys, API-client identity and credential-use requirements. Confirm age and audience eligibility, regional availability and paid versus unpaid data-handling restrictions.
- **Vercel** — Confirm Hobby eligibility for the competition, whether the generation function would count as a prohibited proxy, how Vercel processes end-user content and whether its data processing addendum (DPA) applies.
- **Netlify** — Investigate the Free Usage Tier first among alternatives. Check workload limits, content terms and DPA coverage.
- **Cloudflare** — Retain Workers as a contingency. Check framework compatibility and CPU limits for generation and imports.
- **Whole-project cost** — Verify that hosting, storage, imports, recovery, traffic, monitoring and AI controls can operate together at ₹0 recurring owner cost, including during peak use and quota exhaustion.

## Conditional milestones

**Implementation progress — January 2027.** Milestones 3A and 3B established identity, private persistence, capture APIs and the authenticated workspace. Milestone 3C.0A passed synthetic recovery checks on disposable PostgreSQL 17 in GitHub Actions. Milestone 3C.0B.2A prepared an isolated Cloudflare Workflows experiment with local validation and EU jurisdiction configured for synthetic testing only. Hosted execution requires separate authorization and verification. No production execution provider has been selected.

The original target for the first implementation slice was January 3, 2027. Verify PostgreSQL connectivity and performance, demonstrate browser-independent import recovery and test account isolation before real private imports. Confirm hosting eligibility and complete ₹0 feasibility before deployment. D24 remains proposed and unapproved. Advance when the relevant [acceptance checks](PRD.md) pass. Dates are conditional targets. Protect the manual capture-to-publication journey, security checks and recovery rehearsal before optional infrastructure.

| Window | Outcome after approvals | Exit evidence |
|---|---|---|
| Jan 3–5 | Connect one account, verify browser-independent 90-day hybrid import and manual incremental sync and display a private timeline with a short note (R1–R3, R10). | Demonstrate retry, deduplication and account isolation. |
| Jan 6–12 | Save resources from Chrome and manage their status alongside engineering context (R4–R5). | Demonstrate all three types, incomplete metadata and explicit status changes. |
| Jan 13–19 | Draft manually with hosted AI disabled, inspect, correct and approve a story, preview its visual report and verify a first public link (R6–R9). | Show invalid evidence rejection and a reader comprehension check. |
| Jan 20–25 | Publish approved content, verify privacy, polish visuals and rehearse restoration and prepare the release (R9–R10). | Check the public version during sync, editing, approval, republication and withdrawal. Include automated suite, review findings, release instructions and evidence audit. |

**January 26, 2027** — Submit the verified release and genuine evidence. Record incomplete requirements honestly. Hosted AI remains disabled until separately cleared.

Use provider-native recovery where available and encrypted logical exports kept separately from production and outside GitHub. Verify a backup destination and perform one isolated manual restore before submission. Recovery remains unproven. Defer automated monthly rehearsals, Redis, R2, object storage and separate worker servers unless justified by demonstrated need.

Test and document each slice as it lands. Start CI with the first executable checks. If time tightens, leave secondary work out and bring any primary scope change to the owner and mentor.

Track the [functional prototype](prototype-brief.md) against the [evidence plan](evidence-pack-plan.md).
