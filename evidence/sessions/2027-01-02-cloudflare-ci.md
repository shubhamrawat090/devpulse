# 3C.0B.2A · CI isolation · January 2, 2027

Sources include the owner’s failure report, Git verification and local npm checks from this session. Model, effort and token counts — Not available in source records.

The team committed and pushed [the synthetic trial checkpoint](https://github.com/shubhamrawat090/devpulse/commit/eddecc3dd3f0fab75cc9b96a7f9dcd0fe94751db) for R1–R2 and AD02. Foundation failed when root Vitest discovered the experiment’s Node test and could not resolve Miniflare from the root install.

[Vitest](../../vitest.config.ts) now discovers only `tests/**/*.test.{ts,tsx}`. The [Foundation workflow](../../.github/workflows/ci.yml) keeps the application job unchanged and adds an independent experiment job that runs `npm ci` against its own lockfile, tests and typechecks.

Local checks with existing dependencies passed 87/87 application tests and 7/7 Miniflare tests. The simulator rerun required local dev-registry write access. Both typechecks and root lint passed. YAML comparison confirmed the existing job was unchanged.

Verify both revised GitHub Actions jobs, including the clean experiment install, before any separately authorized hosted trial. No hosted execution occurred.
