# DevPulse

**Do the work. We'll help you tell the story.**

DevPulse will help developers turn GitHub activity, intentionally saved learning resources and brief work notes into a Progress Story they can review and share.

> The hard work should remain yours. The overhead around that hard work should not.

**Status** — The [approved architecture](docs/architecture/architecture.md) is in its first implementation milestone. The workspace preview filters synthetic activity. No accounts, live repositories, publication or AI are connected. Deployment remains gated.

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

## Checks and boundaries

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Use `npm start` after building to serve the production preview locally. [CI](.github/workflows/ci.yml) also applies the migration and verifies it against a disposable PostgreSQL service on an isolated runner. Its trust authentication is for that runner only.

- `src/app` contains the App Router layout, presentation and local preview filters.
- [Domain modules](src/modules/) define ownership for identity, GitHub, synchronization, activity, learning, stories, evidence and publication. Only activity has executable domain logic so far. Keep React, Next.js and database adapters outside the domain.
- `src/server` holds database settings and client creation. The smoke check uses these directly, without exposing a database endpoint.
- `prisma/`, `scripts/` and `tests/` contain migrations, operational checks and unit tests respectively.

## Start here

- Read the [vision and product evolution](docs/product-vision.md) and [product principles](docs/product-principles.md).
- Review [requirements and acceptance scenarios](docs/PRD.md), [decisions](docs/decision-log.md) and the [one-month plan](docs/roadmap.md).
- Follow the [challenge strategy](docs/competition-strategy.md) and [lifecycle evidence](evidence/lifecycle/README.md).
- Before contributing, read [AGENTS.md](AGENTS.md).
