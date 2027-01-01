# 3B.2A · Workspace shell · January 1, 2027

CODEX-3B2A · feature/milestone-3b2a-workspace-shell · base 444b2638b9e07e59a24a781d0401074fb7a22c22. Commit and review pending. Model, reasoning effort and token totals: Not available in source records.

Owner brief: replace the illustrative preview with an authenticated shell. [R3–R5 and R9](../../docs/PRD.md) → [PX-02 and PX-07](../../docs/decision-log.md) → [design](../../DESIGN.md). Codex used repository inspection, the frontend skill, image concept generation, component implementation, terminal checks and browser review. No new product decisions.

Each dynamic page runs the existing actor check before rendering a workspace. Document navigation repeats the check. Configuration failure, signed-out and session error states are separate. No capture queries, sample activity, profile publishing or authentication changes.

## Local checks

Isolated project copy with existing dependencies, no environment files or database connections. npm test passed 65 existing tests. npm run typecheck passed. Initial npm run lint caught JSX in a try block. Separating access resolution from JSX fixed it. Fresh lint, tests, typecheck and npm run build -- --webpack passed. All four production paths returned HTTP 200 with the unavailable gate and no private directory. No CI, OAuth round trip or signed-in database testing.

## Visual comparison

The in-app browser showed the real unavailable state. A temporary static rendering of the same presentation components and CSS allowed navigation checks without a user or a session. Overview → Learning → Enter on the mobile menu → Work Notes → desktop Developer Profile → Overview worked in component review. Saved images are headless Chrome captures. Mobile capture repeated in an exact-width frame after window clipping.

- [Overview](../screenshots/3b2a-overview.png) · component, 1156 × 672. Sidebar, active tint, single divided list, arrows and privacy note match the concept structure. The 248px rail and Arial sizing follow the design tokens.
- [Learning](../screenshots/3b2a-learning.png) · component, 390 × 760. Compact menu replaces sidebar. Bookmark, heading, body and Overview link fit without clipping.
- [Sign-in unavailable](../screenshots/3b2a-gate.png) · production app, 390 × 760. Reused the pulse icon and centered gate. Text identifies missing configuration instead of speculating about downtime.
- Compared navy on near-white, white surfaces, blue controls, icon weight, heading hierarchy, row spacing and navigation order with the concept. Above-the-fold labels match. Descriptions and destination availability text deliberately avoid suggesting existing editing tools, counts or an active public profile. No material layout issues remain in checked views.

Next review should cover configured HTTPS sign-in, denial, session expiry and sign-out before connecting private data.
