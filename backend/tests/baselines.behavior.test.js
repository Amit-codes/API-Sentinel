import { compareResponses, schemaOf } from '../src/modules/baselines/behavior.js';

describe('behavior comparison', () => {
  it('ignores object key order while preserving array order in response values', () => {
    const baselineBody = { user: { id: 1, name: 'Amit' }, roles: ['reader', 'writer'] };
    const reorderedBody = { roles: ['reader', 'writer'], user: { name: 'Amit', id: 1 } };
    const baseline = { statusCode: 200, responseBody: baselineBody, schema: schemaOf(baselineBody) };

    expect(compareResponses(baseline, { statusCode: 200, body: reorderedBody })).toEqual([]);
    expect(compareResponses(baseline, { statusCode: 200, body: { ...reorderedBody, roles: ['writer', 'reader'] } })).toContain('Normalized response body changed.');
  });

  it('detects schema differences across every observed array item shape', () => {
    const baselineBody = { results: [{ id: 1 }, { id: 2 }] };
    const baseline = { statusCode: 200, responseBody: baselineBody, schema: schemaOf(baselineBody) };

    expect(compareResponses(baseline, { statusCode: 200, body: { results: [{ id: 3 }, { id: 'new' }] } })).toContain('Response body schema changed.');
  });

  it('reports status, schema, and body differences independently', () => {
    const baselineBody = { id: 1 };
    const baseline = { statusCode: 200, responseBody: baselineBody, schema: schemaOf(baselineBody) };

    expect(compareResponses(baseline, { statusCode: 404, body: { error: 'missing' } })).toEqual([
      'HTTP status changed from 200 to 404.',
      'Response body schema changed.',
      'Normalized response body changed.',
    ]);
  });
});
