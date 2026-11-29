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

## Evidence report checklist

- [ ] Report generation requires two saved analyses of distinct commits in the selected connected repository.
- [ ] The report includes exact base and head SHAs and the live impact comparison derived from those analyses.
- [ ] The report lists the changed source paths and line counts from GitHub's commit comparison.
- [ ] Execution runs and behavior comparisons are included only when pinned to the selected head SHA.
- [ ] A report includes affected endpoints, related tests, mapping confidence and impact warnings.
- [ ] Missing run or behavior evidence is clearly labeled; the report does not fabricate results.
- [ ] Only approved baseline summaries are included; response bodies, secrets, and personal data are excluded.
- [ ] Markdown download has a repository/commit-specific filename and preserves the report evidence and generation time.
- [ ] Test failure status is reported separately and is never described as an API regression.
