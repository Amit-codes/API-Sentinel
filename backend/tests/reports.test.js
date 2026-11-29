import { createEvidenceReportMarkdown } from '../../frontend/src/lib/report.js';

describe('evidence report markdown', () => {
  const report = {
    repository: { fullName: 'owner/repository' },
    generatedAt: '2026-11-29T10:00:00.000Z',
    impact: {
      base: { commitSha: 'a'.repeat(40), commitRef: 'main' },
      head: { commitSha: 'b'.repeat(40), commitRef: 'feature' },
      summary: { changedFiles: 2, affectedEndpoints: 1, relatedTests: 1, confidence: 'medium', fullSuiteRecommended: true },
      changedFiles: [{ path: 'src/health.js', status: 'modified', additions: 1, deletions: 1 }],
      endpoints: [{ method: 'GET', path: '/api/v1/health', state: 'affected', confidence: 'medium' }],
      tests: [{ path: 'tests/health.test.js', reason: 'Maps to an affected endpoint', confidence: 'high' }],
      warnings: ['Run the full suite.'],
    },
    runs: [{ id: 'run-1', testFramework: 'jest', status: 'failed', conclusion: 'failure', createdAt: '2026-11-29T09:00:00.000Z', workflowUrl: 'https://github.com/owner/repository/actions/runs/1' }],
    regressions: [{ id: 'reg-1', method: 'GET', path: '/api/v1/health', classification: 'behavior_changed', baselineVersion: 1, differences: ['HTTP status changed.'] }],
    baselines: [{ method: 'GET', path: '/api/v1/health', status: 'approved', activeVersion: 1 }],
  };

  it('includes selected commits and the report evidence sections', () => {
    const markdown = createEvidenceReportMarkdown(report);
    expect(markdown).toContain(`Base: \`${'a'.repeat(40)}\``);
    expect(markdown).toContain(`Head: \`${'b'.repeat(40)}\``);
    expect(markdown).toContain('## Impact analysis');
    expect(markdown).toContain('## Test execution');
    expect(markdown).toContain('## Behavior comparisons');
    expect(markdown).toContain('## Approved baselines');
    expect(markdown).toContain('`src/health.js` (+1/-1)');
  });

  it('keeps test failures separate from observed behavior changes and escapes table delimiters', () => {
    const markdown = createEvidenceReportMarkdown({ ...report, impact: { ...report.impact, endpoints: [{ ...report.impact.endpoints[0], path: '/health|admin' }] } });
    expect(markdown).toContain('failed or dispatch failed: 1');
    expect(markdown).toContain('Behavior changed: 1');
    expect(markdown).toContain('`/health\\|admin`');
    expect(markdown).toContain('Test failures alone are not API regressions.');
  });
});
