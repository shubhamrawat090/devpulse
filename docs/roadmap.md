# One-month roadmap

Indicative sequencing only. Confirm challenge dates and owner capacity before committing to dates. The [PRD](PRD.md) defines scope.

## Next checkpoint · architecture review

The owner and technical mentor approved the [PRD](PRD.md) and [D07–D18](decision-log.md) on 2026-12-28 and refinements D19–D23 on 2026-12-29. The period rules, account model, ingestion scope, learning statuses, AI behavior, publication and deletion rules, budget, template and pilot targets are settled. Pilot results remain pending.

After review of this documentation update, evaluate the open technical questions below in a separate architecture milestone. Record both reviewers' verdicts and revisions in [reviews](../evidence/reviews/README.md) before implementation.

| Artifact | Owner | Technical mentor |
|---|---|---|
| PRD | Approved 2026-12-28 | Approved 2026-12-28 |
| D19–D23 | Approved 2026-12-29 | Approved 2026-12-29 |
| Architecture document, still to be drafted | Pending | Pending |

## Open questions, dependencies and failure risks

| Technical question | Dependency or risk | Proposed review or check |
|---|---|---|
| Which free PostgreSQL hosting options are viable? | Storage, connections, inactivity and recovery limits. | Compare quotas, reliability and potential charges without committing to a vendor. |
| How can initial imports run in the background for free? | Execution limits and interrupted work. | Evaluate recovery without a paid queue or always-on owner computer. |
| How will one GitHub App separate sign-in and repository authorization? | Current GitHub requirements for user authorization and installation permissions. | Check platform requirements, DevPulse session creation and isolation of repository grants from identity. |
| How will installation credentials be managed? | Expiration, revocation and disconnection. | Evaluate installation authorization, token generation, refresh, server-side protection and revocation. |
| How will automatic initial imports recover and manual incremental sync reconcile updates? | Pagination, rate limits, retries, duplicates and missed updates. | Evaluate interruption recovery, replay and changes since the last successful sync. |
| How can the extension share web identity securely? | Account mismatch and revoked access. | Review authentication, account switching and isolation. |
| Can browser-local BYOK call Gemini directly? | XSS, provider restrictions and accidental disclosure. | Evaluate local persistence, removal, replacement and request privacy. |
| How will users understand optional BYOK requests? | Provider terms and data handling may change. | Verify applicable Gemini terms, pre-request disclosures and selection preview. Check that user instructions cannot bypass safeguards. |
| How will publication preserve versions? | Private revisions, stale caches and failed replacements. | Evaluate public snapshot storage, stable links, rollback behavior and immediate withdrawal without exposing drafts. |
| How will retention, deletion and unpublishing work? | Cached pages, dependent evidence, backups and logs. | Define retention periods and verify withdrawal, deletion and user retention choices. |
| Can Vercel and supporting free services meet performance needs? | Deployment limits, latency, reliability and possible charges. | Verify current quotas, terms, costs and performance before service selection. Confirm challenge dates and release readiness. |

### Unresolved BYOK and hosting questions

The [BYOK research](research/byok-security-research.md) identifies the following release blockers. Vercel remains the deployment direction under D15. No provider has final infrastructure approval. Keep hosted AI disabled until all release gates are satisfied.

- **Google** — Obtain written clarification on third-party handling of user keys, API-client identity and credential-use requirements. Confirm age and audience eligibility, regional availability and paid versus unpaid data-handling restrictions.
- **Vercel** — Confirm Hobby eligibility for the competition, whether the generation function would count as a prohibited proxy, how Vercel processes end-user content and whether its data processing addendum (DPA) applies.
- **Netlify** — Investigate the Free Usage Tier first among alternatives. Check workload limits, content terms and DPA coverage.
- **Cloudflare** — Retain Workers as a contingency. Check framework compatibility and CPU limits for generation and imports.
- **Whole-project cost** — Verify that hosting, storage, imports, recovery, traffic, monitoring and AI controls can operate together at ₹0 recurring owner cost, including during peak use and quota exhaustion.

## Conditional milestones

Start implementation only after architecture approval by both reviewers. Advance when the relevant [acceptance checks](PRD.md) pass. Week labels indicate sequence, without guaranteed dates.

| Window | Outcome after approvals | Exit evidence |
|---|---|---|
| Week 1 | Connect one account, verify automatic import and manual incremental sync and display a private timeline with a short note (R1–R3, R10). | Demonstrate retry, deduplication and account isolation. |
| Week 2 | Save resources from Chrome and manage their status alongside engineering context (R4–R5). | Demonstrate all three types, incomplete metadata and explicit status changes. |
| Week 3 | Draft manually and with optional Gemini BYOK, inspect, correct and approve a story, then preview its visual report (R6–R8). | Show invalid evidence rejection and a reader comprehension check. |
| Week 4 | Publish approved content, verify privacy, polish visuals and deliver the release (R9–R10). | Check the public version during sync, editing, approval, republication and withdrawal. Include automated suite, review findings, release instructions and evidence audit. |

Test and document each slice as it lands. Start CI with the first executable checks. If time tightens, leave secondary work out and bring any primary scope change to the owner and mentor.
