# Phase 7 technical notes — failure grouping

## Current increment

Failure Insights groups the latest 50 failed or dispatch-failed execution records by the failed GitHub Actions step category. For workflow runs with a GitHub run ID, the API reads the Actions jobs endpoint and retains only bounded job/step names and conclusions in the response. It does not copy logs, test output, artifacts, source code, or runner environment data into API Sentinel. Details are loaded on demand and remain scoped to the connected repository and owner.

Categories are intentionally evidence-limited: dependency installation, runner setup, test suite step, generic workflow failure, or unavailable details. A failed Jest/Vitest step does not prove an assertion failure, identify an endpoint regression, or establish root cause. Users can open the GitHub Actions run for its logs. Dispatch failures with no workflow run ID are reported as workflow failures with no step evidence.

## API

- `GET /api/v1/repositories/:id/failures` — returns up to 50 owner-scoped failed runs grouped by workflow failure category, with commit, framework, failed step names, and Actions URL.

The route requires authentication and an active GitHub App installation. GitHub's Actions jobs endpoint is queried using a short-lived installation token held only in the API process. The response contains no logs or raw test output.

## Boundaries and next increments

This increment groups workflow metadata only. Structured Jest/Vitest result ingestion, assertion-level failure grouping, failure history trends, behavior regression correlation, and generated reports remain future work. A test failure alone never creates a behavior regression.
