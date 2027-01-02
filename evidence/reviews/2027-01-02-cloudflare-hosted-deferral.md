# 3C.0B.6 · Hosted trial deferred

January 2, 2027 · Source: project owner's explicit milestone instruction. Codex recorded the decision against baseline `143edd4100d072797935090522c6a41cffa775b3` and the local 3C.0B.4–5 reviews. Scope covers [R1–R2 and R10](../../docs/PRD.md) and [AD02, AD07 and AD08](../../docs/decision-log.md).

## Owner decision

Retain the [Cloudflare experiment](../../experiments/3c0b-cloudflare-workflows/README.md) solely as a local synthetic simulator. Do not issue account-wide Workers Scripts Write or substitute broader access. Do not authenticate, provision, deploy or trigger hosted resources. The prior EU placement choice and [trial runbook](../../experiments/3c0b-cloudflare-workflows/hosted-trial-runbook.md) confer no execution authority.

Private Workflow bindings remain a possible future design without implementation approval. Cloudflare has not been selected for production. Preserve the ₹0 recurring owner-cost constraint. Any reconsideration requires a new owner decision.

## Technical evidence and limits

- [3C.0B.3](2027-01-02-cloudflare-hosted-readiness.md) recorded account readiness and local simulation evidence. Neither proves hosted recovery, EU placement or complete ₹0 feasibility.
- [3C.0B.4](2027-01-02-cloudflare-provisioning-plan.md) separated creation, deployment, observation and triggering permissions. Its sequence remains historical planning evidence.
- [3C.0B.5](2027-01-02-cloudflare-trigger-permissions.md) found no documented external trigger-only grant for one named Workflow. The owner declined the broader write scope. The review did not establish that every future private design is infeasible.

Hosted tests were not run. Browser-independent imports, PostgreSQL checkpoints and authorization revalidation remain required. The execution provider remains open.
