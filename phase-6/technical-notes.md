# Phase 6 technical notes — response baselines and behavior comparisons

## Current increment

Phase 6 stores endpoint response snapshots supplied by the signed-in repository owner, supports draft and explicitly approved versions, and compares later observations against the active approved version. Reports classify only `unchanged` or `behavior_changed` and record the observed commit, baseline version, HTTP status, schema/body differences and endpoint. A test-suite failure is not used as behavior evidence.

Observations are entered through the Baselines workspace. The feature does not invoke repository endpoints or extract response bodies from Jest/Vitest runs; those integrations require a trusted test-observation protocol. The commit must have a saved Phase 3 analysis and the endpoint must be statically identified with at least medium confidence. Snapshots are limited to 64 KB. Avoid secrets and personal data because supplied response bodies are persisted with their baseline version and comparison report.

Comparisons check, in order, HTTP status, a JSON type/key schema, and normalized JSON body equality (object key ordering is ignored; array order is retained). Latency, headers, semantic equivalence, and automatic baseline approval are not implemented. A changed response is evidence of a behavior difference, not by itself proof that the change is a defect.

When a new baseline version is added, it remains a draft; the previously active version is not silently replaced. Approval explicitly selects the newest version and resumes comparisons against it. All records and endpoints are scoped to the authenticated owner and connected repository.

## API

- `GET /api/v1/repositories/:id/baselines` — lists endpoint candidates from the latest saved analysis, baseline versions and the latest 100 comparisons.
- `POST /api/v1/repositories/:id/baselines` — creates a draft baseline from `{ endpointId, commitSha, statusCode, body }`.
- `POST /api/v1/repositories/:id/baselines/:baselineId/versions` — adds a draft snapshot for a saved analyzed commit.
- `POST /api/v1/repositories/:id/baselines/:baselineId/approve` — approves the newest draft version.
- `POST /api/v1/repositories/:id/baselines/:baselineId/compare` — compares `{ commitSha, statusCode, body }` with the active approved version and persists a report.

All mutating routes require authentication and CSRF validation. Snapshot body size is bounded to 64 KB.
