# 3C.0B.3 · Hosted Cloudflare trial readiness

January 2, 2027 · Codex engineering review of `115208c69641a0d1803eec5a7634a476dc83716e` for [R1–R2 and R10](../../docs/PRD.md), [AD02, AD07 and AD08](../../docs/decision-log.md). Sources are the owner brief, repository, public Actions API and official documentation linked below. Model, effort and token counters — Not available in source records.

**Hold deployment.** The existing code supports a bounded synthetic trial once the owner clears the gates below. No provider selection, production approval or hosted test result follows from this review.

## What is verified

[Foundation 53292120025](https://github.com/shubhamrawat090/devpulse/actions/runs/53292120025) succeeded for this SHA, including both verify and cloudflare-experiment. The [earlier report](../../experiments/3c0b-cloudflare-workflows/test-report.md) records seven local tests. The [current suite](../../experiments/3c0b-cloudflare-workflows/workflow.test.mjs) has eight, including the cold burst. The [local adapter](../../experiments/3c0b-cloudflare-workflows/local-http.mts) shares in-flight creates within one isolate after a simulator race. Hosted CLI starts bypass it. Neither local results nor the separate [PostgreSQL harness](../sessions/2027-01-02-synthetic-execution.md) prove hosted deduplication or database recovery.

## Account readiness

Recorded January 2, 2027 from the owner's update for DevPulse Experiments. This review did not independently inspect the screenshots or access the account.

- **Owner confirmation.** Workers Free is active. No payment method is on file and no Workers Paid subscription is active.
- **Screenshot observations reported by the owner.** Workers & Pages showed no existing projects. The dashboard showed 0 of 100,000 requests used on the displayed day. The Billing screenshot showed no visible billable activity.

These observations establish a starting point only. The request counter does not measure remaining Workflow steps, storage or Observability usage. The Billing view cannot rule out delayed charges or guarantee ₹0 recurring cost. Plan for first-time Worker creation unless a fresh check identifies an authorized existing Worker. No provisioning or deployment is authorized by this record.

## Free limits and ₹0 exposure

Official Cloudflare sources for the allowance, pricing, spending limits and permissions below were verified on **January 2, 2027**. Each link points directly to the relevant documentation.

- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [pricing](https://developers.cloudflare.com/workers/platform/pricing/) give 100,000 requests/day shared with Workflow invocations, reset at 00:00 UTC, 10 ms CPU per HTTP invocation and 128 MB per isolate. Exhaustion can deny service. Workers Paid starts at US$5/month plus potential overages.
- [Workflow limits](https://developers.cloudflare.com/workflows/reference/limits/) give 10 ms CPU per step, 1,024 steps per instance, 1 MiB per non-stream step result, 100 MB state per instance, 100 active instances per account, 100 creations/s, 100,000 queued and three days of completed state. Sleeping and retry waits do not occupy active concurrency. The five-second step timeout cannot extend CPU allowance.
- [Workflow pricing](https://developers.cloudflare.com/workflows/reference/pricing/) lists 3,000 steps/day and 1 GB-month storage. Retries do not add priced steps but consume compute. Idle waits do not consume CPU. Storage includes sleeping, errored and completed instances and uses averaged daily peaks. State writes can fail at the Free cap. Budget sleep conservatively as a step. Even four distinct starts would plan for 12 step calls before retries, not a guaranteed bill or measured usage.
- [Observability Free](https://developers.cloudflare.com/observability/pricing/) includes **0.5 GB of ingestion per day and seven-day retention**, shared across covered products on the account. Ingestion stops at the cap. Missing logs cannot prove absence of work.
- [Workers spending limits](https://developers.cloudflare.com/workers/platform/spend-management/) cover account-wide Workers request and CPU overages. They exclude the US$5 monthly Paid subscription and separate charges for products such as R2, KV and Durable Objects. Metering and enforcement can lag, so the threshold cannot guarantee an exact invoice ceiling. Even a zero overage limit on Paid violates the ₹0 recurring owner-cost constraint. Stay on Free or stop.

## EU boundary and mandatory gates

1. Owner verifies isolated Workers Free account, eligibility, remaining shared usage, billing settings and no paid products, destinations or automatic upgrades. Require headroom for the full run and inspect counters before and after, allowing for reporting delay. Stop on uncertain metering, paid prompts, card requirements, quota errors or unexpected usage. Never upgrade or fall back. Whole-service ₹0 remains unproven.
2. [Jurisdiction](https://developers.cloudflare.com/workflows/reference/data-location/) confines instance execution and persisted instance data to the EU. Management can originate globally and settings live outside the jurisdiction. It does not confine ingress, TLS termination, ordinary Worker handling, logs, traces, operator downloads or subsequent transfers. India is unavailable. Local development ignores placement. Review [logging](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) separately. Disallow optional exports, tracing and payload logging. CLI telemetry opt-out does not disable platform records. Only synthetic IDs and numeric failure counts may be sent. Keep raw CLI output and account metadata out of evidence.
3. Follow the [private runbook](../../experiments/3c0b-cloudflare-workflows/hosted-trial-runbook.md). Verify names and ownership, pinned Wrangler and compatibility date acceptance. Obtain separate owner authorization for provisioning, deployment and triggering. Apply the operation-specific permissions below. Stop on denial or uncertain scope. Never escalate automatically. Revoke trial access afterward.
4. Review [configuration](../../experiments/3c0b-cloudflare-workflows/wrangler.jsonc) before creation. Require no public routes, domains, previews or workers.dev. Immediately after approved deployment require remote describe to report exactly `eu` and verify private settings before triggering. Missing or inconsistent information stops the trial. Placement is immutable. No automatic deletion, recreation or region switch. Description confirms configuration, not physical auditing.

### Minimum permissions by operation

| Operation | Narrowest planned access |
|---|---|
| [Deploy an existing Worker](https://developers.cloudflare.com/workers/authorization/) | Use Individual Workers Editor scoped only to the verified experiment Worker. |
| [Create a new Worker](https://developers.cloudflare.com/workers/authorization/) | If absent, first deployment requires Workers product Admin. Reserve this one-time action for the authorized owner in the isolated account. Stop if private creation is unavailable. Use Worker-scoped Editor thereafter. |
| [Create or update the Workflow definition](https://developers.cloudflare.com/api/workflows/methods/update/) | The API lists Individual Workers Editor. Prefer that grant on the associated existing Worker. This does not authorize creating the Worker itself. First-time end-to-end Wrangler provisioning under that scope remains unverified. |
| [Trigger an instance](https://developers.cloudflare.com/api/workflows/instances/methods/create/) | Prefer separate short-lived, account-owned Workers Scripts Write over Workers Admin. This extends beyond one Worker. Require explicit owner review and approval of that broader scope before credential creation. |

## Proposed acceptance test · hosted cases all NOT RUN

Use the [Worker](../../experiments/3c0b-cloudflare-workflows/worker.mts) unchanged. Freeze revision, record fresh IDs first, use three serial starts plus one identical replay only. Use direct CLI with no local adapter, no database and no outbound integrations. Limit each case to six status reads over 60 seconds. Stop on an unexpected result. A timeout or missing evidence is inconclusive and blocks acceptance.

| Case | Pass criterion | Failure |
|---|---|---|
| Normal and persistence | Set failures to 0. Exit the triggering CLI, wait at least five seconds without polling and inspect in a fresh process. Require complete, value 40, attempt 1, elapsed ≥1,900 ms and matching preparation and final markers. Re-read within retention. | Changed marker, incorrect result or lost state. |
| Transient recovery | Set failures to 1. Require one failed finish and success on attempt 2 with unchanged preparation marker and value 40. | Extra preparation, incorrect attempts or terminal error. |
| Exhaustion | Set failures to 3. Require three failed finish attempts, terminal errored state and no successful output. | Extra retries, success or restart. |
| Sequential duplicate acceptance only | After normal completion, repeat the same ID and payload once within retention. Record acceptance or conflict separately. Require one instance and unchanged start time, marker and output. | Second instance, new execution history or overwritten result. |

If acknowledgment is uncertain, look up the exact ID first. Never issue a new ID or restart to resolve ambiguity. Do not count an unobserved lost acknowledgment as tested. [Retry semantics](https://developers.cloudflare.com/workflows/build/sleeping-and-retrying/) and [retention](https://developers.cloudflare.com/workflows/build/workers-api/) do not establish exactly-once effects. Neither local coordination nor the proposed sequential replay establishes hosted concurrent idempotency. That requires a separately approved simultaneous-start test with independent effect counting.

Record only sanitized revision, plan, jurisdiction, IDs, attempts, timing, marker comparisons, usage deltas and verdicts. No forced host crash, production import, credential rotation, retention-expiry replay or PostgreSQL integration is covered. Owner must separately authorize cleanup. Keep PostgreSQL authoritative and existing release gates intact.
