# Private capture HTTP contract · 3B.1

[PRD](PRD.md) R3–R5 · [D10](decision-log.md) · [Review evidence](../evidence/sessions/2026-12-31-private-capture.md)

All five operations use the existing signed-in web session through privateData. Requests target the configured HTTPS origin. Writes require a matching Origin header and application/json, up to 128 KiB UTF-8. POST also requires Idempotency-Key (1–128 ASCII letters, digits or . _ : -). Use a fresh random UUID per intentional save. Never put secrets in keys or URLs.

| Method and path | Input | Success |
|---|---|---|
| POST /api/resources | url, category and optional metadata | 201 resource |
| GET /api/resources | Optional status and category plus paging | 200 {"items":[…]} |
| PATCH /api/resources/{id}/status | Only status, one of SAVED, IN_PROGRESS, STUDIED | 200 id and status |
| POST /api/work-notes | text and optional occurredAt | 201 work note |
| GET /api/work-notes | Paging | 200 {"items":[…]} |

Paging uses limit 1–50 (default 20) and offset 0–99999 (default 0). Newest savedAt or occurredAt first, descending ID for ties. Concurrent inserts can shift offset pages. Duplicate or unknown list parameters fail. POST and PATCH accept no query parameters. Unsupported write queries return 400 before persistence.

## Example bodies

```json
{"url":"https://example.org/guide","category":"TECHNICAL_REFERENCE","annotation":"Compare approaches"}
```

```json
{"text":"Compared two cache policies","occurredAt":"2026-12-31T10:00:00Z"}
```

Illustrative note response:

```json
{"id":"example","text":"Compared two cache policies","occurredAt":"2026-12-31T10:00:00.000Z","provenance":"SELF_REPORTED"}
```

## Validation and meaning

Text fields are trimmed. Limits count UTF-16 units before trimming. Unknown body fields fail, including ownerId, provenance and initial status. A note needs 1–10000 units of text. Use a valid ISO date-time with seconds, Z or numeric offset and at most three fractional digits. Omit to use server time. Store UTC instants. No related record is needed.

Resources require an absolute HTTP(S) URL up to 4096 units without credentials and a category of LEARNING_MATERIAL, TECHNICAL_REFERENCE or PROJECT_INSPIRATION. Optional title (512), selectedText (10000), annotation (4000), channel (256) and thumbnail (2048) may be absent, null or blank. Channel and thumbnail apply only to identified videos. Thumbnails require HTTPS on i.ytimg.com or img.youtube.com without custom ports. No external fetch occurs.

Return id, originalUrl, category, optional fields, parsed hostname as domain, type, youtubeVideoId, savedAt, status, provenance and statusProvenance. Recognize an 11-character video ID on youtu.be/{id} or youtube.com (also www and m) via /watch?v={id}, /shorts/{id}, /embed/{id} or /live/{id}. Classify as YOUTUBE, otherwise OTHER. A URL alone cannot establish article or documentation type.

Only default ports qualify for YouTube classification. Watch links must have exactly one v parameter. Nonstandard ports or repeated v parameters yield OTHER with no video ID. Omit video-only metadata for ordinary links.

Resource provenance always describes the original CAPTURED save. The initial SAVED status and creation acknowledgements carry CAPTURED statusProvenance. Any real transition makes subsequent list statusProvenance SELF_REPORTED, including IN_PROGRESS, STUDIED and a return to SAVED. The existing trigger appends one history row per actual transition. Repeated status writes leave the row unchanged.

## Retries and privacy

Migration 20261231180000_capture_retries adds two nullable Source columns and a unique ownerId/captureKey index. Keep SHA-256 of the owner and key stable across rotations. New requestDigest values use version-prefixed HMAC-SHA-256 over that lookup digest, operation and sorted flat JSON input. JSON formatting and field order do not matter. Changed field values, omission versus explicit defaults and cross-operation reuse conflict. This authenticates comparisons without encrypting the underlying data.

### Server configuration and rotation

Provision CAPTURE_HMAC_KEYS privately as comma-separated vN:hex entries without whitespace. N is a unique positive version of up to nine digits. Use an independently generated random 32-byte key encoded as 64 lowercase hex characters per version, separate from all identity credentials. Never log, commit or send it to clients. Missing or invalid configuration disables creation with a generic 503. Listing and PATCH require no signing key.

First distribute the new version after the active entry on every instance. Then move it first to sign new requests. Existing retries use their stored version. Never reassign a version. Retain older keys while reservations exist because no expiry is defined. Only versioned HMAC-SHA-256 values are accepted. Unknown or unavailable versions, malformed values and unversioned digests fail closed with 503 even for matching content. No fallback, replacement reservation or automatic rewrite occurs. A valid version with different request content returns 409. See the [release checks](../evidence/sessions/2026-12-31-private-capture.md).

A transaction inserts the source with conflict skipping and creates its detail only for the winner. Concurrent retries wait on uniqueness, then read the committed owner-scoped result under READ COMMITTED. A failed detail rolls back both. The same valid request replays 201 with original ID, timestamp and initial status while the source exists. GET reflects current status. Different keys allow deliberate repeats. Revisit replay snapshots before adding editable detail fields or deletion.

Responses use private, no-store. Errors have a single error string. Invalid input 400, missing session 401, origin mismatch 403, unavailable or foreign resource 404, key conflict 409, unexpected failure 503. No request content is logged by the handlers. Treat saved URLs and text as private untrusted input in future clients.

See [local setup](../README.md) for migration and database-test safeguards. No extension credential flow, enrichment, dashboard, publication or AI is included.

GitHub verified [93c803b5ccb77c38b3d4216c49dd2f66fe7a2e4e](https://github.com/shubhamrawat090/devpulse/commit/93c803b5ccb77c38b3d4216c49dd2f66fe7a2e4e) on `feature/milestone-3b-private-capture`. [Actions run 53015212323](https://github.com/shubhamrawat090/devpulse/actions/runs/53015212323) completed successfully, including migration deployment, marker check and integration tests on disposable PostgreSQL 17, plus the production build.
