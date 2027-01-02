# Local test and session report · January 2, 2027

## 3C.0B.2A · Private trial preparation

CODEX-3C0B2A · Owner brief and local checks at the same baseline as 3C.0B.1. Model, effort and token counters — Not available in source records. No commit. The [runbook](hosted-trial-runbook.md) records official sources, owner permissions and the five pending hosted cases.

- Strict npm run typecheck passed for the Worker and local-only adapter. npm test passed 7/7 in 13.90 seconds. All five prior Miniflare tests passed, including duplicate and concurrent starts, retry recovery and exhaustion. Callbacks were 2,103 ms apart. Two new checks passed for the exact private config and empty HTTP 404 responses to GET and POST on the hosted entry.
- Wrangler 4.177.0 ran from the independent install in a temporary copy of worker.mts and wrangler.jsonc with a fresh home, no inherited account credentials and metrics disabled. Help confirmed deploy, types, workflow list, describe, trigger with positional JSON and --id, instance list and instance describe with --step-output and --json. No authenticated command ran.
- Wrangler types --include-runtime=false generated SPIKE as a Workflow parameterized by SyntheticWorkflow.run payload. Generation verified the binding shape. Generated declarations were temporary, separate from strict source checking.
- Wrangler deploy --dry-run --outdir out validated config and compiled 1.16 KiB (0.60 KiB gzip). Only SPIKE (SyntheticWorkflow) was listed. The emitted Worker contained the Workflow and 404 response, without the local SPIKE.create or SPIKE.get handlers. No upload occurred.
- Miniflare retains its earlier local compatibility date of 2026-12-01. The Wrangler config specifies 2027-01-02. A successful dry-run does not prove the service accepts the date, permits the scoped deployment or has disabled all remote routes.
- **NOT RUN** — account setup, live permission checks, deployment, hosted normal execution, retry recovery, exhaustion, duplicate reconciliation and persisted step inspection. A Worker-scoped Editor is not listed for instance creation. No upgrade, paid service, database access or hosted durability claim.

## Historical 3C.0B.1 results

CODEX-3C0B1 · Owner’s synthetic workflow brief · R1–R2 and AD02/AD07. Baseline e41d5dbff8b5e01812d90429a61a2614974acfab. Model, effort and token counters — Not available in source records. Review pending. No commit or provider decision.

Source of results is the local terminal run using Node 26.13.1, npm 11.20.0, Miniflare 5.20261217.1, Workers types 5.20261229.1 and TypeScript 5.9.3. Codex reviewed official documentation linked in README, built a standalone Worker and exercised loopback HTTP with synthetic inputs. No Cloudflare account or deployment was used.

## Results

- TypeScript strict no-emit check passed. Node syntax checks passed for the runner and test module.
- npm test passed 5/5 in 13.42 seconds with no failures or skips. Tests used a real local Miniflare Workflow binding on an ephemeral loopback port.

| Test | Observed |
|---|---|
| Input boundary | Bad ID, query, nonempty payload, Origin and DELETE rejected. |
| Normal and repeated ID | POST returned 202. Repeat returned 200 for the same active ID. Start connection closed. Separate GET observed complete, value 40, attempt 1. Step callbacks were 2,178 ms apart. Repeating after completion returned the same marker and result. |
| Concurrent duplicate | Two submissions produced one created response and one existing response. Lookup reached complete. |
| Transient injection | First attempt threw. Second succeeded with value 40. |
| Exhaustion | Failure through retry budget reached errored with sanitized feedback. No raw provider exception exposed. |

Separate dev entry smoke test on port 8787 observed 503 Status unconfirmed before creation, 202 on creation and 200 running on lookup. The simulator did not provide a recognized missing-ID error on that path. A missing ID cannot reliably be distinguished from temporary unavailability here.

Early smoke checks exposed Miniflare 5 configuration changes and empty POST streams. The runner uses the manifest format and the Worker checks for actual body content. The final tests above supersede those setup attempts.

## Evidence boundary

The local process remained alive. No machine shutdown, process-crash recovery, retention expiry, deployment change, provider acceptance loss, real quota measurement, database integration or regional enforcement was tested. This does not prove hosted browser-independent durability or ₹0 operation. Any hosted trial requires separate authorization.

## Final EU configuration review

The owner approved EU jurisdiction for synthetic testing only. The final configuration declares `jurisdiction: "eu"` on the Workflow entry. The updated regression suite passed 7/7 locally. TypeScript validation, Wrangler configuration validation, deployment dry-run and bundle inspection passed. No authentication, upload or hosted execution occurred. Actual EU placement requires remote verification after a separately authorized deployment.
