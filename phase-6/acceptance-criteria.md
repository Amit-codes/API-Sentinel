# Phase 6 acceptance checklist

Use a connected Express repository with at least one saved analysis and an endpoint that can be exercised to obtain representative JSON responses.

- [ ] Phase 2 repository ownership and Phase 3 saved endpoint analysis still work.
- [ ] Baselines lists endpoints from the latest saved analysis and shows no fabricated observations.
- [ ] A real observed response can be saved as a draft only when its endpoint and commit belong to the connected repository.
- [ ] Low-confidence/dynamic endpoints, invalid status codes, unknown commits, oversized bodies and cross-owner IDs are rejected safely.
- [ ] A developer explicitly approves a draft; version and approver timestamp are retained.
- [ ] Adding a newer snapshot creates a draft and does not replace the approved version until approval.
- [ ] A response with reordered object keys compares unchanged; a status, schema or body change is recorded with an explanation.
- [ ] Comparison records retain the exact analyzed commit and approved baseline version used.
- [ ] A test-run failure alone never creates a behavior regression.
- [ ] Baseline and comparison data are inaccessible across repository owners.
- [ ] Responses, headers, secrets and personal data are not inferred or collected; supplied JSON bodies are persisted, bounded to 64 KB, and are never included in API Sentinel logs.

Phase 6 currently accepts response observations manually. Automated capture from test runs, latency comparisons and semantic response matching remain future work.
