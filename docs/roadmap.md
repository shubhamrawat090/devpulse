# One-month roadmap

Indicative sequencing only. Confirm challenge dates and owner capacity before committing to dates. The [PRD](PRD.md) defines scope.

## Next checkpoint · architecture review

The owner and technical mentor approved the [PRD](PRD.md) and [D07–D18](decision-log.md) on 2026-12-28. The period rules, account model, ingestion scope, learning statuses, AI behavior, publication and deletion rules, budget, template and pilot targets are settled. Pilot results remain pending.

After review of this documentation update, evaluate the open technical questions below in a separate architecture milestone. Record both reviewers' verdicts and revisions in [reviews](../evidence/reviews/README.md) before implementation.

| Artifact | Owner | Technical mentor |
|---|---|---|
| PRD | Approved 2026-12-28 | Approved 2026-12-28 |
| Architecture document, still to be drafted | Pending | Pending |

## Open questions, dependencies and failure risks

| Technical question | Dependency or risk | Proposed review or check |
|---|---|---|
| Which free PostgreSQL hosting options are viable? | Storage, connections, inactivity and recovery limits. | Compare quotas, reliability and potential charges without committing to a vendor. |
| How can background processing run for free? | Execution limits and interrupted work. | Evaluate recovery without a paid queue or always-on owner computer. |
| How should GitHub App authentication and sync work? | Installation permissions, credential lifecycle and disconnection. | Check separation from sign-in, revocation and webhook shutdown. |
| How should initial import and reconciliation work? | Pagination, rate limits, retries, duplicates and missed updates. | Evaluate partial import recovery, replay and reconciliation. |
| How can the extension share web identity securely? | Account mismatch and revoked access. | Review authentication, account switching and isolation. |
| Can browser-local BYOK call Gemini directly? | XSS, provider restrictions and accidental disclosure. | Evaluate local persistence, removal, replacement and request privacy. |
| How can shared Gemini usage stay free? | Quota exhaustion, concurrent requests and billing exposure. | Verify available limits, usage caps, exhaustion messaging and prevention of paid overages. |
| How will retention, deletion and unpublishing work? | Cached pages, dependent evidence, backups and logs. | Define retention periods and verify withdrawal, deletion and user retention choices. |
| Can Vercel and supporting free services meet performance needs? | Deployment limits, latency, reliability and possible charges. | Verify current quotas, terms, costs and performance before service selection. Confirm challenge dates and release readiness. |

## Conditional milestones

Start implementation only after architecture approval by both reviewers. Advance when the relevant [acceptance checks](PRD.md) pass. Week labels indicate sequence, without guaranteed dates.


| Window | Outcome after approvals | Exit evidence |
|---|---|---|
| Week 1 | Connect one account, import GitHub activity and display a private timeline with a short note (R1–R3, R10). | Demonstrate retry, deduplication and account isolation. |
| Week 2 | Save resources from Chrome and manage their status alongside engineering context (R4–R5). | Demonstrate all three types, incomplete metadata and explicit status changes. |
| Week 3 | Generate, inspect, correct and approve a story, then preview its visual report (R6–R8). | Show invalid evidence rejection and a reader comprehension check. |
| Week 4 | Publish approved content, verify privacy, polish visuals and deliver the release (R9–R10). | Anonymous-view checks, automated suite, review findings, release instructions and evidence audit. |

Test and document each slice as it lands. Start CI with the first executable checks. If time tightens, leave secondary work out and bring any primary scope change to the owner and mentor.
