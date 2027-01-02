# Private Workflow trial · owner runbook

**Prepared only. All account and hosted actions require separate approval.** No production code, real activity, personal data, database, other bindings or paid services. Limit the trial to three synthetic executions and one repeated start. Never put secrets in payloads, shell history, reports or screenshots.

## Before any deployment

1. Have the owner verify an isolated account on Workers Free, existing usage and available quota. Stop on any payment prompt, card requirement, paid upgrade, add-on or unclear plan. No automatic paid fallback. The [Free limits](https://developers.cloudflare.com/workflows/reference/limits/) include 10 ms CPU per step and three days of completed state retention. [Pricing](https://developers.cloudflare.com/workflows/reference/pricing/) lists 3,000 steps/day and 100,000 shared daily requests. Inspect usage before and after. These limits do not prove ₹0 operation.
2. Confirm Worker `devpulse-3c0b-synthetic-spike` and Workflow `devpulse-3c0b-synthetic` are unused or belong to this authorized experiment. For an existing Workflow verify its jurisdiction before proceeding.
3. Inspect the exact `wrangler.jsonc` used for deployment.
4. Verify the only Workflow specifies exactly `"jurisdiction": "eu"` before first deployment.
5. Confirm workers_dev and preview_urls are false and no public URLs, routes or custom domains are enabled in configuration or on any existing Worker.
6. Deploy only with separate explicit owner authorization after the permission review and local checks below.
7. Immediately run `wrangler workflows describe devpulse-3c0b-synthetic` using the pinned CLI below.
8. Verify the returned jurisdiction is exactly `eu`.
9. Block all triggers until remote jurisdiction and private settings are verified.
10. Stop at any point on missing, unexpected or conflicting jurisdiction information. Never fall back to another region.

[Workflow jurisdiction](https://developers.cloudflare.com/workflows/reference/data-location/) is immutable from creation. Removing the setting cannot change it. A change requires a new Workflow name or deletion and recreation. Deletion destroys all instances. Never automatically delete or recreate a Workflow.

Instances execute and persist data within the selected jurisdiction. Workflow settings are stored outside it. This does not guarantee EU-only ingress, Worker request handling, logs, other services or subsequent transfers. India is unavailable. Approval covers synthetic testing only and excludes personal and production data. Local development ignores jurisdiction. Miniflare cannot verify hosted placement.

An owner with Workers product Admin may pre-create an empty private Worker named devpulse-3c0b-synthetic-spike. Only proceed if creation can avoid even temporary public URLs. If the dashboard forces publication, stop. Do not use a public starter template. Verify no routes, custom domains, workers.dev, version URLs or previews before proceeding.

Only after separate authorization, have a person with API Token Provisioning or Super Administrator authority and the requisite underlying permissions use Account settings → Access management → Account API tokens. Prefer a short-lived account-owned token scoped to Specified Workers → devpulse-3c0b-synthetic-spike → Individual Workers Editor. No zone, DNS, route, billing, database or storage permissions. Do not use Wrangler OAuth login for this granular setup. Use the owner's approved secret manager to supply CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID to the appropriate process only. Do not use the project environment files.

## Permission split

| Operation | Documented access and review decision |
|---|---|
| Create Worker | Workers product Admin. Keep this with the owner. |
| Deploy existing Worker | Individual Workers Editor on this Worker. The [Workflow create/update API](https://developers.cloudflare.com/api/workflows/methods/update/) also lists Individual Workers Editor. End-to-end Wrangler provisioning under this scope is unverified. |
| Inspect | Prefer Individual Workers Metadata Read-Only on this Worker for [Workflow list](https://developers.cloudflare.com/api/workflows/methods/list/), [instance list](https://developers.cloudflare.com/api/workflows/instances/methods/list/) and [instance detail](https://developers.cloudflare.com/api/workflows/instances/methods/get/). Verify scoped visibility. |
| Trigger an instance | [Instance creation](https://developers.cloudflare.com/api/workflows/instances/methods/create/) lists Workers Admin or Workers Scripts Write. It does **not** list Individual Workers Editor. Pre-creating the Worker narrows deployment privileges but does not establish a Worker-only trigger path. |

Keep deployment and Workflow updates on the Worker-scoped Editor credential. For triggers prefer a separate short-lived account-owned Workers Scripts Write token over Workers Admin. Limit it to the isolated experiment account. This is account/product access and extends beyond one Worker. **The owner must explicitly review and authorize this broader scope before token creation.** Otherwise defer triggers. Never broaden permissions automatically.

On denial, stop and record the command, operation, HTTP status, sanitized error code and permission named by Cloudflare. If the response does not specify a permission, mark it unknown and cite the API requirement separately. Never share raw logs or expand the grant by guessing.

Sources: [Wrangler authorization](https://developers.cloudflare.com/workers/authorization/), [account tokens](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/), [Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/workflows/).

## Future CLI procedure — not executed

Use PowerShell 7.3+ with standard native argument passing, from an isolated copy of this package without any private project files. Use Node directly to preserve quoted JSON and avoid fetching a different CLI. Check the exact config and tests first. No environment overrides, routes or extra deployment flags.

```powershell
$cli = './node_modules/wrangler/bin/wrangler.js'
$flow = 'devpulse-3c0b-synthetic'
$env:WRANGLER_SEND_METRICS = 'false'
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run typecheck
npm.cmd test
node $cli deploy --dry-run --config wrangler.jsonc
```

Stop on any failure. Confirm the sole binding is SPIKE → SyntheticWorkflow. Both workers_dev and preview_urls must remain explicitly false. No routes or domains may be present. [Wrangler config](https://developers.cloudflare.com/workers/wrangler/configuration/) defaults can publish a route-less Worker if the opt-out is removed. [Version URLs](https://developers.cloudflare.com/workers/configuration/previews/) can retain previous settings when omitted. No local check certifies remote settings.

After separate owner authorization and setup, run each command separately. Stop on failure.

```powershell
node $cli deploy --config wrangler.jsonc
node $cli workflows describe devpulse-3c0b-synthetic
```

Require exactly `eu` in the remote jurisdiction field. Stop without triggering if absent, unexpected or conflicting. Recheck the dashboard for any public URL, route, domain or unexpected binding and stop if found. Do not send public HTTP probes.

```powershell
node $cli workflows list
node $cli workflows instances list $flow
```

Use fresh synthetic IDs for each trial. Record the exact IDs before issuing the commands. The CLI passes params directly to the Workflow. The ID alone does not inject faults. Never use latest for reconciliation.

### 1. Normal and 5. Persisted progress

```powershell
node $cli workflows trigger $flow '{"failures":0}' --id synthetic-normal-201
```

Record acknowledgment and let the CLI process exit. Do not keep a local server running. Wait at least five seconds. In a separate invocation, re-establish only the local variables and authorized access if necessary.

```powershell
node $cli workflows instances describe $flow synthetic-normal-201 --step-output
node $cli workflows instances describe $flow synthetic-normal-201 --json
```

Look for complete status, prepare and finish step results, intervening two-second sleep, matching marker, value 40 and attempt 1. Repeat describe after a minute within retention. Compare the same marker and timestamps. A missing detail is unverified. Exiting the client does not simulate a Cloudflare crash, forced replay or region outage.

### 2. Transient recovery

```powershell
node $cli workflows trigger $flow '{"failures":1}' --id synthetic-retry-202
node $cli workflows instances describe $flow synthetic-retry-202 --step-output
```

Repeat describe after five seconds. Expect the finish step to fail once and succeed on attempt 2. Verify the first persisted step and final marker agree.

### 3. Exhaustion

```powershell
node $cli workflows trigger $flow '{"failures":3}' --id synthetic-fail-203
node $cli workflows instances describe $flow synthetic-fail-203 --json
```

Allow time for the sleep and two one-second retries. Inspect the three finish attempts and expected errored state. Record only synthetic results. An expected Workflow error is distinct from a CLI authorization failure.

### 4. Duplicate and uncertain acceptance

```powershell
node $cli workflows trigger $flow '{"failures":0}' --id synthetic-normal-201
node $cli workflows instances describe $flow synthetic-normal-201 --step-output
node $cli workflows instances list $flow
```

Repeat during retention only. Record the actual duplicate response. Do not assume CLI errors equal Workers binding errors. Confirm one instance, unchanged marker, start time and output. If acknowledgment is lost, describe that exact ID first. Never restart, delete or switch IDs to hide uncertainty. On ambiguous results stop and review. Do not treat ID reuse after retention as permanent deduplication.

For each case record plan, CLI version, deployment revision, synthetic ID, status, observed attempts, elapsed time, counters and verdict. Stop on unintended disclosure, unexpected costs or permission denial. After review, have the owner revoke trial access and separately authorize any cleanup. No provider or private-data approval follows from these tests.
