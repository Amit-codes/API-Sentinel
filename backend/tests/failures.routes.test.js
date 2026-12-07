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
const COMMIT_OWNED = 'a'.repeat(40);
const COMMIT_FOREIGN = 'b'.repeat(40);
const CSRF = 'phase-seven-test-csrf-token';
const repository = { _id: REPOSITORY, ownerUserId: OWNER, installationId: 'install-1', ownerLogin: 'owner', name: 'fixture', status: 'connected' };
const installation = { installationId: 'install-1', ownerUserId: OWNER, status: 'active' };
let executionRuns;
let githubFailures;

function matches(record, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && '$in' in expected) return expected.$in.includes(record[key]);
    return record[key] === expected;
  });
}

function leanQuery(value) {
  return { lean: async () => value };
}

jest.unstable_mockModule('../src/database/models/Repository.js', () => ({
  Repository: { findOne: (filter) => leanQuery(matches(repository, filter) ? repository : null) },
}));
jest.unstable_mockModule('../src/database/models/GitHubInstallation.js', () => ({
  GitHubInstallation: { findOne: (filter) => leanQuery(matches(installation, filter) ? installation : null) },
}));
jest.unstable_mockModule('../src/database/models/ExecutionRun.js', () => ({
  ExecutionRun: {
    find: jest.fn((filter) => ({
      sort() { return this; },
      limit() { return this; },
      lean: async () => executionRuns.filter((run) => matches(run, filter)),
    })),
  },
}));
jest.unstable_mockModule('../src/modules/github/githubApp.service.js', () => ({
  getSentinelWorkflowFailures: jest.fn((...args) => githubFailures(...args)),
}));

const { ExecutionRun } = await import('../src/database/models/ExecutionRun.js');
const { getSentinelWorkflowFailures } = await import('../src/modules/github/githubApp.service.js');
const { listFailureGroups } = await import('../src/modules/execution/failures.controller.js');
const { requireAuthentication } = await import('../src/middleware/authenticate.js');
const { requireGitHubApp } = await import('../src/middleware/requireGitHubApp.js');
const { errorHandler } = await import('../src/middleware/errorHandler.js');

const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false, store: new session.MemoryStore() }));
app.post('/test/login', (req, res) => {
  req.session.userId = req.body.userId;
  req.session.csrfToken = CSRF;
  res.status(204).end();
});
app.get('/api/v1/repositories/:id/failures', requireAuthentication, requireGitHubApp, listFailureGroups);
app.use(errorHandler);

const failureUrl = `/api/v1/repositories/${REPOSITORY}/failures`;

beforeEach(() => {
  executionRuns = [];
  githubFailures = jest.fn().mockResolvedValue([]);
  jest.clearAllMocks();
});

describe('Phase 7 failure insights route', () => {
  it('keeps a failed dispatch with no workflow ID visible as a generic failure without fabricated step evidence', async () => {
    executionRuns = [{
      _id: '444444444444444444444444',
      repositoryId: REPOSITORY,
      ownerUserId: OWNER,
      status: 'dispatch_failed',
      conclusion: null,
      workflowRunId: null,
      workflowUrl: null,
      commitSha: COMMIT_OWNED,
      commitRef: 'main',
      testFramework: 'jest',
      createdAt: new Date('2026-12-01T00:00:00Z'),
    }];
    const agent = request.agent(app);
    await agent.post('/test/login').send({ userId: OWNER });

    const response = await agent.get(failureUrl);

    expect(response.status).toBe(200);
    expect(response.body.data.groups).toHaveLength(1);
    expect(response.body.data.groups[0]).toMatchObject({
      type: 'workflow',
      label: 'Workflow failed; inspect Actions logs',
      count: 1,
      runs: [{ commitSha: COMMIT_OWNED, workflowUrl: null, failedSteps: [] }],
    });
    expect(getSentinelWorkflowFailures).not.toHaveBeenCalled();
  });

  it('does not expose another owner’s repository failure groups', async () => {
    executionRuns = [{
      _id: '444444444444444444444444',
      repositoryId: REPOSITORY,
      ownerUserId: OWNER,
      status: 'failed',
      conclusion: 'failure',
      workflowRunId: '123',
      workflowUrl: 'https://github.com/owner/fixture/actions/runs/123',
      commitSha: COMMIT_OWNED,
      commitRef: 'main',
      testFramework: 'jest',
      createdAt: new Date('2026-12-01T00:00:00Z'),
    }];
    const otherOwner = request.agent(app);
    await otherOwner.post('/test/login').send({ userId: OTHER_OWNER });

    const response = await otherOwner.get(failureUrl);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('REPOSITORY_NOT_FOUND');
    expect(ExecutionRun.find).not.toHaveBeenCalled();
  });

  it('filters failed records by both the selected repository and authenticated owner', async () => {
    executionRuns = [
      {
        _id: '444444444444444444444444', repositoryId: REPOSITORY, ownerUserId: OWNER,
        status: 'failed', conclusion: 'failure', workflowRunId: '123',
        workflowUrl: 'https://github.com/owner/fixture/actions/runs/123', commitSha: COMMIT_OWNED,
        commitRef: 'main', testFramework: 'jest', createdAt: new Date('2026-12-01T00:00:00Z'),
      },
      {
        _id: '555555555555555555555555', repositoryId: REPOSITORY, ownerUserId: OTHER_OWNER,
        status: 'failed', conclusion: 'failure', workflowRunId: '456',
        workflowUrl: 'https://github.com/owner/fixture/actions/runs/456', commitSha: COMMIT_FOREIGN,
        commitRef: 'main', testFramework: 'jest', createdAt: new Date('2026-12-02T00:00:00Z'),
      },
    ];
    githubFailures = jest.fn().mockResolvedValue([{ name: 'Tests', steps: ['Run full Jest suite'] }]);
    const owner = request.agent(app);
    await owner.post('/test/login').send({ userId: OWNER });

    const response = await owner.get(failureUrl);

    expect(response.status).toBe(200);
    expect(ExecutionRun.find).toHaveBeenCalledWith(expect.objectContaining({
      repositoryId: REPOSITORY,
      ownerUserId: OWNER,
      status: { $in: ['failed', 'dispatch_failed'] },
    }));
    expect(response.body.data.groups.flatMap((group) => group.runs.map((run) => run.commitSha))).toEqual([COMMIT_OWNED]);
    expect(githubFailures).toHaveBeenCalledTimes(1);
    expect(githubFailures).toHaveBeenCalledWith('install-1', 'owner', 'fixture', '123');
  });
});
