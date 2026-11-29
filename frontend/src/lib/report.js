function escapeMarkdown(value) {
  return String(value ?? '').replaceAll('\\', '\\\\').replaceAll('|', '\\|').replaceAll('`', '\\`').replaceAll('\n', ' ');
}

export function createEvidenceReportMarkdown(report) {
  const { repository, impact, runs, baselines, regressions, generatedAt } = report;
  const failedRuns = runs.filter((run) => ['failed', 'dispatch_failed'].includes(run.status));
  const changed = regressions.filter((item) => item.classification === 'behavior_changed');
  const unchanged = regressions.filter((item) => item.classification === 'unchanged');
  return [
    `# API Sentinel report — ${escapeMarkdown(repository.fullName)}`,
    '',
    `Generated: ${new Date(generatedAt).toISOString()}`,
    `Base: \`${impact.base.commitSha}\` (${escapeMarkdown(impact.base.commitRef)})`,
    `Head: \`${impact.head.commitSha}\` (${escapeMarkdown(impact.head.commitRef)})`,
    '',
    '## Impact analysis',
    `- Changed files: ${impact.summary.changedFiles}`,
    `- Affected endpoints: ${impact.summary.affectedEndpoints}`,
    `- Related tests: ${impact.summary.relatedTests}`,
    `- Mapping confidence: ${impact.summary.confidence}`,
    `- Full suite recommended: ${impact.summary.fullSuiteRecommended ? 'yes' : 'no'}`,
    '',
    '### Changed files',
    ...(impact.changedFiles.length ? impact.changedFiles.map((item) => `- ${item.status}: \`${escapeMarkdown(item.previousPath ? `${item.previousPath} → ${item.path}` : item.path)}\` (+${item.additions ?? 0}/-${item.deletions ?? 0})`) : ['- No changed files were reported.']),
    '',
    '### Affected endpoints',
    ...(impact.endpoints.length ? impact.endpoints.map((item) => `- ${item.method} \`${escapeMarkdown(item.path)}\` (${item.state}, ${item.confidence} confidence)`) : ['- No affected endpoints were identified.']),
    '',
    '### Related tests',
    ...(impact.tests.length ? impact.tests.map((item) => `- \`${escapeMarkdown(item.path)}\` — ${escapeMarkdown(item.reason)} (${item.confidence} confidence)`) : ['- No related tests were identified.']),
    '',
    '### Analysis warnings',
    ...(impact.warnings.length ? impact.warnings.map((item) => `- ${escapeMarkdown(item)}`) : ['- None.']),
    '',
    '## Test execution',
    `Runs at head commit: ${runs.length}; failed or dispatch failed: ${failedRuns.length}.`,
    ...(runs.length ? runs.map((run) => `- ${run.testFramework || 'test'} suite — ${run.conclusion || run.status} (${new Date(run.createdAt).toISOString()})${run.workflowUrl ? ` — ${run.workflowUrl}` : ''}`) : ['- No execution run is recorded for this head commit.']),
    '',
    '## Behavior comparisons',
    `- Behavior changed: ${changed.length}`,
    `- Unchanged: ${unchanged.length}`,
    ...(regressions.length ? regressions.map((item) => `- ${item.method} \`${escapeMarkdown(item.path)}\` — ${item.classification}; baseline v${item.baselineVersion}; ${item.differences.map(escapeMarkdown).join(' ') || 'no differences'}`) : ['- No behavior comparisons are recorded for this head commit.']),
    '',
    '## Approved baselines',
    ...(baselines.length ? baselines.map((item) => `- ${item.method} \`${escapeMarkdown(item.path)}\` — ${item.status}${item.activeVersion ? `, active v${item.activeVersion}` : ''}`) : ['- No approved response baselines are recorded.']),
    '',
    '> Behavior changes are observations, not proof of a defect. Test failures alone are not API regressions.',
  ].join('\n');
}
