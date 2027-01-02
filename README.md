# DevPulse

**Do the work. We'll help you tell the story.**

DevPulse will help developers turn GitHub activity, intentionally saved learning resources and brief work notes into a Progress Story they can review and share.

> The hard work should remain yours. The overhead around that hard work should not.

**Status** — The PRD and architecture are approved. DevPulse includes GitHub authentication foundations, an authenticated [workspace](DESIGN.md), PostgreSQL-backed [private resource and work-note capture](docs/private-capture.md), a Learning dashboard and Overview feeds. The synthetic PostgreSQL execution harness passed disposable GitHub Actions validation. An isolated Cloudflare Workflows experiment has passed local checks. Live GitHub authorization, hosted execution, production synchronization and complete ₹0 operating feasibility remain unverified. Hosted AI remains disabled.

3C.0C.4 schema and migration validation passed in [disposable PostgreSQL CI](https://github.com/shubhamrawat090/devpulse/actions/runs/53303816447). The [3C.0C.5 readiness review](evidence/reviews/2027-01-02-guarded-admission-leasing-readiness.md) is complete. Guarded PostgreSQL admission and leasing await approval and implementation. Hosted execution and live synchronization remain unverified.

**January 26, 2027 MVP target.** The [delivery contract](docs/2027-01-02-mvp-delivery-contract.md) requires GitHub and Codeforces imports, explicit LeetCode and GeeksforGeeks activity confirmation, and Chrome extension capture of resources and personal notes. These are delivery requirements, with acceptance still pending.

## Local development

Use Node 26 (also configured in CI), npm 11 and PostgreSQL 17. From the repository root, install the locked dependencies and generate the Prisma client. The preview can run without a database.

```sh
npm ci
npm run db:generate
npm run dev
```

Visit [localhost](http://localhost:3000). Use Ctrl+C to stop the development server.

## Database setup

Create an empty development database with a role allowed to create tables. Use local PostgreSQL or an isolated Neon Free development branch if available. Neon remains an evaluation candidate. Copy `.env.example` to `.env` without overwriting an existing file. In PowerShell use `Copy-Item .env.example .env` on first setup. Keep all credentials out of Git and browser-visible variables.

Set `DATABASE_URL` to your PostgreSQL connection string. For Neon use its pooled URL for runtime and set `DIRECT_URL` to the direct URL for the same branch and database. Keep TLS enabled on remote connections. For local PostgreSQL leave the direct URL empty to reuse the runtime URL. URL-encode credentials.

```sh
npm run db:migrate
npm run db:check
```

Review the target before applying migrations. The first migration creates only a Foundation marker. The check reads it through Prisma and disconnects. For future schema changes run `npx prisma migrate dev --name descriptive_name` against a disposable development database with shadow database access. Review SQL and regenerate the client.

## Identity foundation (Milestone 3A)

Sign-in is disabled without the four server settings in `.env.example`. Use only the existing GitHub App direction. Configure its HTTPS callback at `/api/auth/callback/github` on the exact `BETTER_AUTH_URL` origin (no trailing slash). Supply the App's `GITHUB_APP_CLIENT_ID` and `GITHUB_APP_CLIENT_SECRET` privately. Grant read-only **Email addresses** account permission. DevPulse requires a verified primary email and a stable numeric GitHub ID. Sign-in does not install the App or select repositories.

Set `BETTER_AUTH_SECRETS` to comma-separated positive version numbers and independent random base64url values separated by a colon, newest first. Generate at least 32 random bytes per version outside the repository. Retain old keys until protected data is migrated or invalidated. Never use a public environment prefix. Leave legacy singleton secrets unset. Live OAuth remains unverified. See the [3A review](evidence/sessions/2026-12-31-milestone-3a.md) before activation.

Run `npm run test:db` only after migration on a disposable PostgreSQL database. It creates and removes synthetic fixtures. Loopback is accepted by default. For an authorized remote test, independently verify the endpoint, role, database and TLS first. Set `DEVPULSE_TEST_TARGET_SHA256` in the test process to the lowercase SHA-256 hex digest of the expected pooled hostname concatenated with the database path (including its leading slash). No protocol, credentials, port or query parameters enter this digest. Keep the fingerprint outside project files. Run tests without concurrent writers.

## Checks and boundaries

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Use `npm start` after building to serve the production preview locally. [CI](.github/workflows/ci.yml) also applies the migration and verifies it against a disposable PostgreSQL service on an isolated runner. Its trust authentication is for that runner only.

- `src/app` contains the App Router layout, presentation and local preview filters.
- [Domain modules](src/modules/) define ownership for identity, GitHub, synchronization, activity, learning, stories, evidence and publication. Keep React, Next.js and database adapters outside the domain. Private requests enter through [the session-checked DAL](src/server/dal.ts).
- `src/server` holds database settings and client creation. The smoke check uses these directly, without exposing a database endpoint.
- `prisma/`, `scripts/` and `tests/` contain migrations, operational checks and unit tests respectively.

## Start here

- Read the [vision and product evolution](docs/product-vision.md) and [product principles](docs/product-principles.md).
- Review [requirements and acceptance scenarios](docs/PRD.md), [decisions](docs/decision-log.md) and the [one-month plan](docs/roadmap.md).
- Follow the [challenge strategy](docs/competition-strategy.md) and [lifecycle evidence](evidence/lifecycle/README.md).
- Before contributing, read [AGENTS.md](AGENTS.md).
