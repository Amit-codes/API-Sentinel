import express from 'express';
import session from 'express-session';
import request from 'supertest';
import { jest } from '@jest/globals';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/api-sentinel-test';
process.env.SESSION_SECRET = 'api-sentinel-test-session-secret-32';
process.env.GITHUB_CLIENT_ID = 'test-client-id';
process.env.GITHUB_CLIENT_SECRET = 'test-client-secret';
process.env.GITHUB_APP_ID = '12345';
process.env.GITHUB_APP_SLUG = 'api-sentinel-test';
process.env.GITHUB_APP_PRIVATE_KEY = 'test-private-key';
process.env.GITHUB_WEBHOOK_SECRET = 'test-webhook-secret';

const OWNER = '111111111111111111111111';
const OTHER_OWNER = '999999999999999999999999';
const REPOSITORY = '222222222222222222222222';
const ENDPOINT = '333333333333333333333333';
const ANALYSIS_A = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const ANALYSIS_B = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const COMMIT_A = 'a'.repeat(40);
const COMMIT_B = 'b'.repeat(40);
const CSRF = 'phase-six-test-csrf-token';
const repository = { _id: REPOSITORY, ownerUserId: OWNER, installationId: 'install-1', status: 'connected' };
const installation = { installationId: 'install-1', ownerUserId: OWNER, status: 'active' };
const analyses = [
  { _id: ANALYSIS_A, repositoryId: REPOSITORY, ownerUserId: OWNER, commitSha: COMMIT_A, status: 'completed', createdAt: new Date('2026-01-01') },
  { _id: ANALYSIS_B, repositoryId: REPOSITORY, ownerUserId: OWNER, commitSha: COMMIT_B, status: 'completed', createdAt: new Date('2026-01-02') },
];
const endpoints = analyses.map((analysis) => ({ _id: ENDPOINT, analysisId: analysis._id, repositoryId: REPOSITORY, ownerUserId: OWNER, method: 'GET', path: '/api/items', confidence: 'high' }));
let baselines;
let regressions;
let nextBaselineId;

function query(value) {
  return {
    sort() { return this; },
    limit() { return this; },
    lean: async () => value,
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}
function matches(record, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === 'status' && expected && typeof expected === 'object' && '$in' in expected) return expected.$in.includes(record[key]);
    if (key === 'confidence' && expected && typeof expected === 'object' && '$in' in expected) return expected.$in.includes(record[key]);
    if (key === 'activeVersion' && expected && typeof expected === 'object' && '$ne' in expected) return record[key] !== expected.$ne;
    return record[key] === expected;
  });
}

jest.unstable_mockModule('../src/database/models/Repository.js', () => ({
  Repository: { findOne: (filter) => query(matches(repository, filter) ? repository : null) },
}));
jest.unstable_mockModule('../src/database/models/GitHubInstallation.js', () => ({
  GitHubInstallation: { findOne: (filter) => query(matches(installation, filter) ? installation : null) },
}));
jest.unstable_mockModule('../src/database/models/Analysis.js', () => ({
  Analysis: { findOne: (filter) => query(analyses.filter((item) => matches(item, filter)).sort((a, b) => b.createdAt - a.createdAt)[0] || null) },
}));
jest.unstable_mockModule('../src/database/models/Endpoint.js', () => ({
  Endpoint: {
    findOne: (filter) => query(endpoints.find((item) => matches(item, filter)) || null),
    find: (filter) => query(endpoints.filter((item) => matches(item, filter))),
  },
}));
jest.unstable_mockModule('../src/database/models/BehaviorBaseline.js', () => ({
  BehaviorBaseline: {
    find: (filter) => query(baselines.filter((item) => matches(item, filter))),
    findOne: (filter) => query(baselines.find((item) => matches(item, filter)) || null),
    create: async (input) => {
      if (baselines.some((item) => item.repositoryId === input.repositoryId && item.ownerUserId === input.ownerUserId && item.method === input.method && item.path === input.path)) {
        throw Object.assign(new Error('duplicate key'), { code: 11000 });
      }
      const baseline = {
        ...input,
        _id: String(nextBaselineId++).padStart(24, '0'),
        activeVersion: null,
        versions: input.versions.map((version) => ({ ...version })),
        async save() {},
        toObject() { return this; },
      };
      baselines.push(baseline);
      return baseline;
    },
  },
}));
jest.unstable_mockModule('../src/database/models/Regression.js', () => ({
  Regression: {
    find: (filter) => query(regressions.filter((item) => matches(item, filter))),
    create: async (input) => {
      const report = { ...input, _id: '666666666666666666666666', createdAt: new Date(), toObject() { return this; } };
      regressions.push(report);
      return report;
    },
  },
}));

const { baselineRouter } = await import('../src/modules/baselines/baselines.routes.js');
const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false, store: new session.MemoryStore() }));
app.post('/test/login', (req, res) => {
  req.session.userId = OWNER;
  req.session.csrfToken = CSRF;
  res.status(204).end();
});
app.use('/api/v1/repositories/:id/baselines', baselineRouter);
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } }));
const repositoryUrl = `/api/v1/repositories/${REPOSITORY}/baselines`;
const validSnapshot = (commitSha = COMMIT_A, body = { items: [{ id: 1 }] }) => ({ commitSha, statusCode: 200, body });

beforeEach(() => {
  baselines = [];
  regressions = [];
  nextBaselineId = 1;
});

describe('Phase 6 baseline API flow', () => {
  it('requires an authenticated session and CSRF token for mutations', async () => {
    const anonymous = await request(app).get(repositoryUrl);
    expect(anonymous.status).toBe(401);

    const agent = request.agent(app);
    await agent.post('/test/login');
    const noCsrf = await agent.post(repositoryUrl).send({ endpointId: ENDPOINT, ...validSnapshot() });
    expect(noCsrf.status).toBe(403);
  });

  it('creates a draft, explicitly approves it, and records the approved version in comparisons', async () => {
    const agent = request.agent(app);
    await agent.post('/test/login');
    const emptyList = await agent.get(repositoryUrl);
    expect(emptyList.status).toBe(200);
    expect(emptyList.body.data).toMatchObject({ baselines: [], regressions: [], analysisCommitSha: COMMIT_B });
    expect(emptyList.body.data.endpoints).toEqual([{ id: ENDPOINT, method: 'GET', path: '/api/items', confidence: 'high' }]);

    const created = await agent.post(repositoryUrl).set('x-csrf-token', CSRF).send({ endpointId: ENDPOINT, ...validSnapshot() });
    expect(created.status).toBe(201);
    expect(created.body.data.baseline).toMatchObject({ status: 'draft', activeVersion: null });
    const baselineId = created.body.data.baseline.id;

    const approved = await agent.post(`${repositoryUrl}/${baselineId}/approve`).set('x-csrf-token', CSRF).send({});
    expect(approved.status).toBe(200);
    expect(approved.body.data.baseline).toMatchObject({ status: 'approved', activeVersion: 1 });
    expect(approved.body.data.baseline.versions[0].approvedAt).toBeTruthy();

    const comparison = await agent.post(`${repositoryUrl}/${baselineId}/compare`).set('x-csrf-token', CSRF).send(validSnapshot(COMMIT_B, { items: [{ id: 'changed' }] }));
    expect(comparison.status).toBe(201);
    expect(comparison.body.data.regression).toMatchObject({ baselineVersion: 1, commitSha: COMMIT_B, classification: 'behavior_changed' });
    expect(comparison.body.data.regression.differences).toContain('Normalized response body changed.');

    const unchanged = await agent.post(`${repositoryUrl}/${baselineId}/compare`).set('x-csrf-token', CSRF).send(validSnapshot(COMMIT_B, { items: [{ id: 1 }] }));
    expect(unchanged.body.data.regression.classification).toBe('unchanged');
    expect(unchanged.body.data.regression.differences).toEqual([]);
  });

  it('keeps the prior active version when a newer draft is added until that draft is approved', async () => {
    const agent = request.agent(app);
    await agent.post('/test/login');
    const created = await agent.post(repositoryUrl).set('x-csrf-token', CSRF).send({ endpointId: ENDPOINT, ...validSnapshot() });
    const baselineId = created.body.data.baseline.id;
    await agent.post(`${repositoryUrl}/${baselineId}/approve`).set('x-csrf-token', CSRF).send({});

    const added = await agent.post(`${repositoryUrl}/${baselineId}/versions`).set('x-csrf-token', CSRF).send(validSnapshot(COMMIT_B, { items: [{ id: 2 }] }));
    expect(added.status).toBe(201);
    expect(added.body.data.baseline).toMatchObject({ status: 'draft', activeVersion: 1 });
    expect(added.body.data.baseline.versions).toHaveLength(2);

    const stillUsingV1 = await agent.post(`${repositoryUrl}/${baselineId}/compare`).set('x-csrf-token', CSRF).send(validSnapshot(COMMIT_B, { items: [{ id: 1 }] }));
    expect(stillUsingV1.body.data.regression.baselineVersion).toBe(1);

    const reapproved = await agent.post(`${repositoryUrl}/${baselineId}/approve`).set('x-csrf-token', CSRF).send({});
    expect(reapproved.body.data.baseline.activeVersion).toBe(2);
  });

  it('rejects unverified commits, low-confidence endpoints, and oversized snapshots', async () => {
    const agent = request.agent(app);
    await agent.post('/test/login');
    const unknownCommit = await agent.post(repositoryUrl).set('x-csrf-token', CSRF).send({ endpointId: ENDPOINT, ...validSnapshot('c'.repeat(40)) });
    expect(unknownCommit.status).toBe(400);
    expect(unknownCommit.body.error.code).toBe('BASELINE_COMMIT_MISMATCH');

    endpoints[0].confidence = 'low';
    const lowConfidence = await agent.post(repositoryUrl).set('x-csrf-token', CSRF).send({ endpointId: ENDPOINT, ...validSnapshot() });
    expect(lowConfidence.status).toBe(400);
    expect(lowConfidence.body.error.code).toBe('ENDPOINT_NOT_BASELINEABLE');
    endpoints[0].confidence = 'high';

    const oversized = await agent.post(repositoryUrl).set('x-csrf-token', CSRF).send({ endpointId: ENDPOINT, ...validSnapshot(COMMIT_A, { text: 'x'.repeat(65 * 1024) }) });
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('RESPONSE_SNAPSHOT_TOO_LARGE');
  });

  it('does not expose another owner’s repository or a malformed baseline identifier', async () => {
    const agent = request.agent(app);
    await agent.post('/test/login');
    const otherRepositoryUrl = '/api/v1/repositories/777777777777777777777777/baselines';
    const otherRepository = await agent.get(otherRepositoryUrl);
    expect(otherRepository.status).toBe(404);

    baselines.push({ _id: '888888888888888888888888', repositoryId: REPOSITORY, ownerUserId: OTHER_OWNER, method: 'GET', path: '/api/items', versions: [], activeVersion: null });
    const foreignBaseline = await agent.post(`${repositoryUrl}/888888888888888888888888/approve`).set('x-csrf-token', CSRF).send({});
    expect(foreignBaseline.status).toBe(404);
    expect(foreignBaseline.body.error.code).toBe('BASELINE_NOT_FOUND');

    const malformedId = await agent.post(`${repositoryUrl}/not-an-object-id/approve`).set('x-csrf-token', CSRF).send({});
    expect(malformedId.status).toBe(404);
    expect(malformedId.body.error.code).toBe('BASELINE_NOT_FOUND');
  });
});
