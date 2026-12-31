# Milestone 3A — Data model and identity foundation

December 31, 2026 · main · Baseline `13eb3d868db9211c93b74f55b7214222d92d3b5f` · Pending owner and technical mentor review

## Outcome and scope

Established the private storage and server identity boundary for [R3–R5, R7, R9–R10](../../docs/PRD.md) and the identity portion of R1. [D05, D07, D08, D10, D12, D13, D19 and D23](../../docs/decision-log.md) and [AD06–AD08](../../docs/architecture/architecture.md) remain in force. The local checks and synthetic PostgreSQL integration suite passed. Live GitHub sign-in is **unverified**. No provider selection, production access or deployment.

## Authentication decision

Use **Better Auth 1.7.32** with its Prisma adapter and PostgreSQL database sessions. Added server-only 0.0.1 as a build boundary. The package registry listed stable 1.7.32 with Next 16, Prisma/client 7, React 19 and pg 8 peer ranges. Existing Next 16.5.3, Prisma/client/adapter-pg 7.10.1, pg 8.23.1 and Vitest 5.1.2 were retained. Node 26.13.1 and npm 11.20.0 were used locally. This is an implementation choice for review, not a new product decision.

Official sources in this record were consulted December 31, 2026.

| Option | Fit and decision |
| --- | --- |
| Better Auth | [Prisma 7 integration](https://www.prisma.io/docs/guides/authentication/better-auth/nextjs), [Next.js](https://better-auth.com/docs/integrations/next), [Prisma adapter](https://better-auth.com/docs/adapters/prisma), [database](https://better-auth.com/docs/concepts/database) and [sessions](https://better-auth.com/docs/concepts/session-management) support a modular server setup. [GitHub](https://better-auth.com/docs/authentication/github) describes GitHub App email permission. [Options](https://better-auth.com/docs/reference/options), [OAuth](https://better-auth.com/docs/concepts/oauth), [accounts](https://better-auth.com/docs/concepts/users-accounts) and [security](https://better-auth.com/docs/reference/security) expose scope, mapping, encryption, cookie, origin, session and key controls. Requires additional digest and rotation safeguards below. |
| Auth.js | [Getting started](https://authjs.dev/getting-started), [adapter API](https://authjs.dev/reference/core/adapters) and [Prisma 7 guide](https://www.prisma.io/docs/guides/authentication/authjs/nextjs) offer a viable App Router/database session route with provider account IDs, revocation and user deletion. The guide installs next-auth@beta. Registry versions observed were stable 4.24.15 and beta 5.0.0-beta.32. [Rotation guidance](https://authjs.dev/guides/refresh-token-rotation) leaves rotation and races to the application. Would need custom App scope/profile, encrypted adapter writes, session digest handling and verified cookie/CSRF behavior. No exact-stack test run. |
| Minimal custom | Full control of GitHub numeric IDs, expiring grants, digest storage and concurrency, but responsible for OAuth state, PKCE, cookie signing, CSRF, revocation, deletion and security maintenance. Unnecessary because the supported library provides the protocol and encryption primitives. |

## GitHub identity boundary

- One GitHub App only. Continue with GitHub authenticates an individual. Installation, repository grants, explicit selection and future imports remain separate. No repository action follows login. No extra OAuth App.
- [Registration](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app), [best practices](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app), [authorization](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) and [refresh](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens) govern over generic OAuth examples. New GitHub.com registrations from January 5, 2027 require expiring user tokens. Only offline_access is requested. It requests expiry, not repository permissions. Expect eight-hour access and six-month rotating refresh credentials. Use returned expirations and reject incomplete grants.
- Inspected the pinned provider implementation. Its default read:user and user:email scopes are disabled. Its accountSubject reads profile.id. Only a positive safe numeric subject is accepted. The database binds a unique provider and decimal subject to one internal user. Neither username nor email establishes identity. Linking and implicit merges are disabled. A colliding email cannot provision a second binding by email.
- Request [Email addresses: read-only](https://docs.github.com/en/rest/users/emails) account permission. Use the authenticated email list and require a verified primary even if the public field is absent. No fabricated or unverified contact. Users without an accessible verified primary cannot sign in with this configuration. Review that failure experience before rollout.
- [Setup](../../README.md) and the placeholder template document BETTER_AUTH_URL, BETTER_AUTH_SECRETS, GITHUB_APP_CLIENT_ID and GITHUB_APP_CLIENT_SECRET alongside DATABASE_URL and DIRECT_URL. Register the exact HTTPS origin plus /api/auth/callback/github. Supply secrets privately, never in client configuration. Missing configuration fails closed. No credentials or runtime test users were created.
- Only same-origin POST sign-in and sign-out and GET GitHub callback reach the handler. The server fixes provider, redirect and input. Browser callers cannot request extra scopes, arbitrary linking, provider tokens or a session JSON dump. Better Auth owns state and S256 PKCE, server-side exchange, origin and CSRF checks. The authorization URL was tested locally without sending it. OAuth state consumption must still be verified end-to-end.
- Secure, HttpOnly, SameSite=Lax signed session cookie. Seven-day fixed lifetime chosen for review. Cookie cache and account cookie disabled. The Prisma session extension converts session write and lookup values to SHA-256 digests and restores the presented opaque value in memory. PostgreSQL enforces digest format. Database-backed session validation rejects stale, revoked, tampered and disabled sessions. Account deletion must first reconcile dependencies and revoke applicable grants. Sign-out alone does not disconnect an installation.

## AD08 custody

Inspected better-auth/dist/oauth2/link-account.mjs, oauth2/utils.mjs, crypto/index.mjs and the installed GitHub provider. The provider parses both expirations. Better Auth account.encryptOAuthTokens defaults off, so the configuration explicitly enables it. Initial and updated OAuth access/refresh fields use setTokenUtil and the library's symmetricEncrypt. The versioned envelope uses managed-nonce XChaCha20-Poly1305 with SHA-256 key derivation. Database checks require a paired, versioned ciphertext shape and both expirations, or both tokens cleared. Passwords and ID tokens are disallowed. A format check alone cannot authenticate ciphertext. Tests used the installed library's encryption APIs and synthetic material, not a successful OAuth callback.

Use protected server configuration outside PostgreSQL, independent random keys and positive version numbers. Add the new version first, preserve previous decryption keys, re-encrypt or invalidate all old data and verify before retiring keys. Coordinate session invalidation and pending sign-ins during rotation. Do not assume a signing secret change preserves active cookies. No production secret manager or key rotation job was created.

The generic refresh path is blocked. Library encryption alone does not fence concurrent refresh attempts. The internal custody service uses an injected exchange/revocation interface and never returns raw credentials. It consumes the old pair in one conditional database write and increments an epoch before remote I/O. Only one claimant can exchange. The pair and both expirations are then written together under that epoch if still empty. A lost claim requires re-reading state. Missing, expired or failed grants require reconnection. An uncertain write attempts conditional invalidation of the exact replacement and remote revocation. Disconnect locks the row, clears both credentials, advances the epoch and attempts revocation while retaining identity.

This is intentionally fail-closed: interrupted exchange can cost a reconnect. External exchange and a database commit cannot be one atomic transaction. Simultaneous database and provider outages may prevent confirmation of invalidation. Future callers must pause on uncertain state, revalidate authorization, and surface unconfirmed revocation. Live transport, disconnect UI, remote revocation, repository authorization and job coordination are not wired. Never pass GitHub credentials to the browser, logs or future jobs. Gemini storage is unrelated.

## Private data model and access

- User, Account, Session and Verification are the single library-compatible identity set. Optional image, account disable time, UTC timestamps and a configurable PostgreSQL-validated timezone (default UTC) support later UI. Verification holds temporary protocol state.
- Source provides an owned typed identity for LearningResource and WorkNote. Resource captures original URL, domain, metadata, personal context, category, save time and status. SAVED is the default. STUDIED remains self-reported. A database trigger appends LearningStatusChange on actual transitions. WorkNote requires self-reported provenance and no resource. URL derivation and capture validation belong to the next service, not a public endpoint here.
- Story owns numbered StoryRevision rows with period and timezone. The current pointer is scoped by owner and story. Each append creates Overview, Building, Learning, Timeline, Projects and Provenance sections. Claim belongs to one revision section. RevisionSource stores a minimal title/domain fallback or note text at selection time. EvidenceLink must resolve both claim and snapshot within the same owner and revision. No publication or approval state transition exists here.
- Composite keys and foreign keys, restricted history changes and forward-only pointer updates protect revision integrity. A serializable append transaction verifies selection, assembles sources, sections, claims and links, then advances the expected pointer. Failures roll back. Referenced sources cannot be silently removed. Explicit AD06 erasure policy and semantic evidence review remain future work.
- Following [Next.js server authorization guidance](https://nextjs.org/docs/app/guides/authentication), privateData resolves the signed database session on each request, checks active verified GitHub identity and provides scoped operations. Internal services accept trusted actors for tests. Client owner fields are never spread into queries. Missing and foreign IDs produce the same error. DTOs project explicit fields. Dynamic auth responses use private, no-store. No business routes are exposed. No RLS was added. Restrict future access to this boundary and keep raw Prisma out of UI code.

## Migration and validation

The ignored local configuration was parsed privately. Both URLs matched the owner-supplied Singapore endpoint, role, database, TLS and direct/pooled roles. No shell override was detected. Preflight twice verified the Foundation marker and sole completed migration, expected public tables/indexes and absence of other application objects. Neither local environment file was edited. The backup environment file was never opened.

Reviewed additive migration `20261231000000_identity_and_private_sources` generated from the schema with the existing Foundation excluded, plus explicit PostgreSQL checks and triggers. Applied with migrate deploy via the direct URL. Foundation migration unchanged. The pooled smoke check passed. No reset, schema drop or destructive migration.

| Executed check | Result |
| --- | --- |
| Prisma format, validate and npm run db:generate | Exit 0 |
| npm run db:migrate and npm run db:check | Exit 0 for each |
| Prisma migrate diff from configured datasource to schema with exit-code | Exit 0, no model drift. Custom triggers checked by integration behavior. |
| npm test | 15 passed, including configuration, PKCE URL, identity mapping, cookie options, encryption, tamper and key rotation checks |
| npm run test:db | 14 passed on isolated Neon with synthetic users, including indirect ownership, snapshot integrity, rollback, signed database sessions, concurrent rotation, disconnect and lost replacement acknowledgment |
| Independent direct post-check | Both migrations finished, 15 validated foreign keys including 11 composite, original marker intact and all 14 new tables empty |
| npm run typecheck, npm run lint and npm run build | Exit 0 for each |
| npm ci --ignore-scripts --no-audit --no-fund --offline --dry-run | Exit 0, dependency plan only |

Early checks exposed a test import alias, an omitted timezone in a fixture and a cleanup dependency. Removing users before referenced stories failed the source protection constraint. Verified the four synthetic accounts from the first two attempts and removed only those fixtures in dependency order. Final teardown removes owned stories then users in one transaction. The Windows sandbox initially denied Turbopack junction creation. The same build succeeded with the required access. The pg driver warned about future sslmode semantics. Prefer explicit verify-full before a driver upgrade. No environment changes were made.

CI now runs the database suite on disposable PostgreSQL 17. Local equivalents ran on Windows and Neon PostgreSQL 18.7. No fresh Linux runner, hosted GitHub Actions run or production deployment was performed. No commit or push.

## Review gates and next checkpoint

Review the fixed session lifetime, key custody, verified-email failure policy, callback error redaction, secure origin/proxy settings, disconnect and account erasure ordering. Verify real GitHub App consent, state replay rejection, PKCE exchange, private-email access, actual encrypted writes, denial, logout, refresh and revocation only with separately authorized credentials. Do not assume a real login from synthetic session tests.

After owner and mentor acceptance, prioritize the private manual resource and note capture service with explicit intent, derived metadata, idempotency and two-account tests. No extension, editor, actual GitHub import, workflows, AI, public publishing, sharing or Resume Studio work started.
