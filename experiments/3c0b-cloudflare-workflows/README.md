# Synthetic Workflows spike · 3C.0B.2A

Private trial preparation only. Nothing has been deployed. Local tests require no account, credentials, environment files or database. Wrangler 4.177.0 is pinned in this independent package. Read the [hosted trial runbook](hosted-trial-runbook.md) before any future account operation.

The Wrangler entry worker.mts exports SyntheticWorkflow and an unconditional HTTP 404. Only local.mjs loads local-http.mts for the unauthenticated loopback simulator. Never deploy the local entry. Wrangler instance commands invoke the Workflow directly with explicit synthetic JSON. The URL conventions below apply only to Miniflare.

## Run from this directory

Use Node 26 (tested on 26.13.1) and npm. The independent lockfile pins the simulator and development tools. On Windows PowerShell use npm.cmd if needed.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm test
npm run dev
```

In another terminal use curl.exe on Windows or curl elsewhere. Save the ID before submitting.

```sh
curl -X POST http://127.0.0.1:8787/runs/synthetic-normal-101
curl -X POST http://127.0.0.1:8787/runs/synthetic-normal-101
curl http://127.0.0.1:8787/runs/synthetic-normal-101
curl -X POST http://127.0.0.1:8787/runs/synthetic-retry-102
curl http://127.0.0.1:8787/runs/synthetic-retry-102
curl -X POST http://127.0.0.1:8787/runs/synthetic-fail-103
curl http://127.0.0.1:8787/runs/synthetic-fail-103
```

Repeat GET after several seconds. Leave the simulator process running when closing the initiating client. Stop with Ctrl+C. Treat each simulator launch as disposable. Use fresh numbers for new runs.

## Local HTTP contract

- Only synthetic IDs of the form synthetic-MODE-N with one to eight decimal digits are accepted. Send no body, Origin or query. Do not use personal identifiers. Mode determines the entire input.
- Concurrent POSTs for one ID share the pending create in the local adapter isolate. The creator returns 202. Followers and later duplicates identified by `instance.already_exists` query the instance and return 200 with its current status. An unconfirmed creation returns 503. No restart or replacement ID is issued. This local coordination provides no cross-isolate or hosted guarantee.
- GET uses the same binding lookup and returns the provider state. A recognized missing identifier returns 404. Unrecognized errors return 503. After ambiguous creation, check that same ID and retry only that ID within retention. Do not interpret an unknown response as proof of absence.
- The first step stores a synthetic marker, value and timestamp. A two-second Workflow sleep separates it from a second step that doubles the value and returns the marker, attempt and elapsed milliseconds. No client state is needed. Each step has a stable name and separate step.do boundary.
- Edit the policy in worker.mts between fresh runs to change the retry limit, backoff, delay or per-attempt timeout. Defaults are two retries, constant one-second delay and five-second timeout. Normal injects no faults, retry throws on attempt one, fail throws through the configured budget. Terminal failure is visible as errored with a sanitized message. No raw provider errors are returned.
- local.mjs uses the Miniflare 5 Worker manifest and workflow binding directly. It disables telemetry and remote request metadata lookup, and rejects Worker outbound fetches. No additional application storage or queue bindings are configured. TypeScript transpilation is in memory. Run the separate typecheck.

## Provider findings and open gates

[Workflows overview](https://developers.cloudflare.com/workflows/) and [trigger guide](https://developers.cloudflare.com/workflows/build/trigger-workflows/) describe managed execution and instance lookup after dispatch. [Workers API](https://developers.cloudflare.com/workflows/build/workers-api/) documents that retained IDs collide on create. The ID limit is 100 characters. Retention expiry or deletion can permit reuse. A provider ID cannot provide permanent business deduplication.

[Sleeping and retrying](https://developers.cloudflare.com/workflows/build/sleeping-and-retrying/) describes persisted step results, sleeps and retries. Completed results can be reused on recovery. A retried callback may repeat an external effect if interrupted before recording its result. Future business writes would still require database checkpoints and fences. A crash before provider acceptance remains a separate dispatch problem.

[Free limits](https://developers.cloudflare.com/workflows/reference/limits/) and [pricing](https://developers.cloudflare.com/workflows/reference/pricing/) list 100,000 daily requests shared with Workers, 3,000 steps/day, 1 GB-month storage, 100 concurrent instances/account, 1,024 steps/workflow and three days of completed state and log retention. Limits describe 10 ms active CPU per step while pricing describes 10 ms per invocation. Measure replay and initialization before assuming headroom. Sleep wall time does not establish CPU use. Recheck billing dates, exhaustion behavior and shared limits before any trial.

**Before first deployment**, verify that the only Workflow in wrangler.jsonc has jurisdiction exactly `eu`. The owner approved EU placement for synthetic testing only. Follow the [mandatory remote check](hosted-trial-runbook.md) before triggering any instance. Deployment and the broader trigger permission require separate approval.

[Cloudflare data location](https://developers.cloudflare.com/workflows/reference/data-location/) fixes jurisdiction at creation. Removing the property leaves an existing Workflow unchanged. Changing placement requires a new Workflow name or deletion and recreation. Deletion also removes all instances. Never automatically delete, recreate or switch regions.

Workflow instances execute and persist their data within the selected jurisdiction. Settings are stored outside it. This does not guarantee EU-only ingress, Worker request handling, logs, unrelated services or onward transfers. India is not an available Workflow jurisdiction. Production and personal data remain out of scope. Local development ignores jurisdiction, so Miniflare cannot demonstrate hosted placement.

[Prisma 7 Workers guidance](https://www.prisma.io/docs/guides/v7/deployment/cloudflare-workers) describes nodejs_compat and PrismaPg. This spike uses neither. Independently test Prisma 7.10.1, its generated prisma-client-js client, adapter-pg 7.10.1 and pg 8.23.1 with the actual runtime before assuming support. A newer [Hyperdrive example](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/prisma-orm/) does not certify these pins. Future review must cover binding-specific connection lifecycle, TLS, uncached reads, transactions, CPU and cross-region latency without changing the web runtime.

See [local evidence](test-report.md). Hosted durability, upgrade and rollback behavior, retention, cost and data handling remain open.
