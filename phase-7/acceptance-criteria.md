# Phase 7 acceptance checklist — failure grouping

- [ ] Failure Insights lists groups from real failed execution records only.
- [ ] Failed runs are scoped to the authenticated owner and selected connected repository.
- [ ] GitHub Actions job metadata is fetched with the installation token and no token is returned or persisted.
- [ ] Dependency installation, runner setup, test suite step, generic workflow failure, and unavailable details are distinguished only when the step metadata supports it.
- [ ] Missing workflow IDs and unavailable Actions details remain visible without fabricated test-level evidence.
- [ ] Groups link to the corresponding GitHub Actions run and show the exact commit SHA.
- [ ] No workflow logs, test output, artifacts, or source contents are copied into API Sentinel.
- [ ] A failed test run is not labeled an API behavior regression.
- [ ] An owner cannot read another owner's failure groups.

The current increment classifies workflow steps, not individual test assertions or root causes.
