# Phase 7 technical notes — failure grouping

## Current increment

Failure Insights groups the latest 50 failed or dispatch-failed execution records by the failed GitHub Actions step category. For workflow runs with a GitHub run ID, the API reads the Actions jobs endpoint and retains only bounded job/step names and conclusions in the response. It does not copy logs, test output, artifacts, source code, or runner environment data into API Sentinel. Details are loaded on demand and remain scoped to the connected repository and owner.

Categories are intentionally evidence-limited: dependency installation, runner setup, test suite step, generic workflow failure, or unavailable details. A failed Jest/Vitest step does not prove an assertion failure, identify an endpoint regression, or establish root cause. Users can open the GitHub Actions run for its logs. Dispatch failures with no workflow run ID are reported as workflow failures with no step evidence.

## API

- `GET /api/v1/repositories/:id/failures` — returns up to 50 owner-scoped failed runs grouped by workflow failure category, with commit, framework, failed step names, and Actions URL.

The route requires authentication and an active GitHub App installation. GitHub's Actions jobs endpoint is queried using a short-lived installation token held only in the API process. The response contains no logs or raw test output.

## Evidence reports

The Reports page generates an on-demand Markdown report from two saved analyses, the Phase 4 live impact comparison, execution runs pinned to the selected head SHA, and Phase 6 response comparisons pinned to that same SHA. It includes changed file paths and line counts, affected endpoints, related test mappings, confidence and warnings, run status and Actions links, behavior comparison outcomes, and approved baseline summaries. Only approved baselines are listed; response bodies are never included.

Reports are generated in the browser and downloaded locally. They are not persisted as a new record. A report requires two saved, distinct commit analyses and uses the same owner-scoped APIs and checks as Impact Analysis, Test Runs, and Baselines. If execution or behavior evidence is absent for the head commit, the report says so explicitly. A behavior change remains an observation, and test failures are reported separately.

The report formatter escapes Markdown control characters in repository paths and evidence labels. It includes the exact base and head SHAs and a generation timestamp so exported files retain their provenance.

## Boundaries and next increments

Structured Jest/Vitest result ingestion, assertion-level failure grouping, failure history trends, automatic behavior regression correlation, and persisted report history remain future work. A test failure alone never creates a behavior regression.
