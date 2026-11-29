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
const CSRF = 'settings-test-csrf-token';
const notificationId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const state = { settings: null, usage: null, notifications: [], runCount: 2 };

function query(value) {
  return {
    sort() { return this; },
    limit() { return this; },
    lean: async () => value,
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

jest.unstable_mockModule('../src/database/models/WorkspaceSettings.js', () => ({
  WorkspaceSettings: {
    findOneAndUpdate: (filter, update) => {
      if (!state.settings) state.settings = { ownerUserId: filter.ownerUserId, executionEnabled: true, monthlyTestRunLimit: 50, notifications: { runSucceeded: false, runFailed: true } };
      if (update.$set) Object.entries(update.$set).forEach(([key, value]) => {
        const parts = key.split('.');
        if (parts.length === 2) state.settings[parts[0]][parts[1]] = value;
        else state.settings[key] = value;
      });
      return query(state.settings);
    },
  },
}));
jest.unstable_mockModule('../src/database/models/MonthlyUsage.js', () => ({
  MonthlyUsage: {
    findOne: (filter) => query(state.usage?.ownerUserId === filter.ownerUserId && state.usage?.monthKey === filter.monthKey ? state.usage : null),
    updateOne: async (filter, update) => { if (!state.usage) state.usage = { ...update.$setOnInsert }; },
    findOneAndUpdate: (filter, update) => {
      if (!state.usage || state.usage.ownerUserId !== filter.ownerUserId || state.usage.monthKey !== filter.monthKey || state.usage.testRunRequests >= filter.testRunRequests.$lt) return query(null);
      state.usage.testRunRequests += update.$inc.testRunRequests;
      return query(state.usage);
    },
  },
}));
jest.unstable_mockModule('../src/database/models/ExecutionRun.js', () => ({ ExecutionRun: { countDocuments: async () => state.runCount } }));
jest.unstable_mockModule('../src/database/models/UserNotification.js', () => ({
  UserNotification: {
    find: () => query(state.notifications),
    countDocuments: async () => state.notifications.filter((item) => !item.readAt).length,
    findOneAndUpdate: (filter, update) => {
      const item = state.notifications.find((notification) => notification._id === filter._id && notification.ownerUserId === filter.ownerUserId);
      if (!item) return query(null);
      item.readAt = update.$set.readAt;
      return query(item);
    },
    updateMany: async (filter, update) => {
      state.notifications.filter((item) => item.ownerUserId === filter.ownerUserId && !item.readAt).forEach((item) => { item.readAt = update.$set.readAt; });
    },
  },
}));

const { settingsRouter } = await import('../src/modules/settings/settings.routes.js');
const { reserveMonthlyTestRun } = await import('../src/modules/settings/settings.service.js');
const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false, store: new session.MemoryStore() }));
app.post('/test/login', (req, res) => { req.session.userId = OWNER; req.session.csrfToken = CSRF; res.status(204).end(); });
app.use('/api/v1/settings', settingsRouter);
app.use((error, _req, res, _next) => res.status(error.status || (error.name === 'ZodError' ? 400 : 500)).json({ error: { code: error.code || 'INTERNAL_ERROR', message: error.message } }));

beforeEach(() => {
  state.settings = null;
  state.usage = null;
  state.notifications = [{ _id: notificationId, ownerUserId: OWNER, repositoryId: '222222222222222222222222', repositoryName: 'owner/repo', runId: 'bbbbbbbbbbbbbbbbbbbbbbbb', type: 'run_failed', title: 'Test run failed', message: 'owner/repo · 12345678 · jest full suite', commitSha: '12345678', workflowUrl: null, readAt: null, createdAt: new Date('2026-11-29T00:00:00Z') }];
  state.runCount = 2;
});

describe('workspace settings API', () => {
  it('requires a signed-in owner and returns defaults plus monthly usage', async () => {
    expect((await request(app).get('/api/v1/settings')).status).toBe(401);
    const agent = request.agent(app);
    await agent.post('/test/login');
    const response = await agent.get('/api/v1/settings');
    expect(response.status).toBe(200);
    expect(response.body.data.settings).toEqual({ executionEnabled: true, monthlyTestRunLimit: 50, notifications: { runSucceeded: false, runFailed: true } });
    expect(response.body.data.usage).toMatchObject({ testRunRequests: 2, limit: 50, remaining: 48 });
    expect(response.body.data.notifications).toHaveLength(1);
    expect(response.body.data.unreadCount).toBe(1);
  });

  it('requires CSRF for updates and validates monthly limits', async () => {
    const agent = request.agent(app);
    await agent.post('/test/login');
    expect((await agent.patch('/api/v1/settings').send({ executionEnabled: false })).status).toBe(403);
    const invalid = await agent.patch('/api/v1/settings').set('x-csrf-token', CSRF).send({ monthlyTestRunLimit: 0 });
    expect(invalid.status).toBe(400);
    const saved = await agent.patch('/api/v1/settings').set('x-csrf-token', CSRF).send({ executionEnabled: false, monthlyTestRunLimit: 12, notifications: { runSucceeded: true } });
    expect(saved.status).toBe(200);
    expect(saved.body.data.settings).toEqual({ executionEnabled: false, monthlyTestRunLimit: 12, notifications: { runSucceeded: true, runFailed: true } });
  });

  it('marks notifications read only for the signed-in owner', async () => {
    const agent = request.agent(app);
    await agent.post('/test/login');
    const read = await agent.patch(`/api/v1/settings/notifications/${notificationId}/read`).set('x-csrf-token', CSRF);
    expect(read.status).toBe(200);
    expect(read.body.data.notification.readAt).toBeTruthy();
    const missing = await agent.patch('/api/v1/settings/notifications/cccccccccccccccccccccccc/read').set('x-csrf-token', CSRF);
    expect(missing.status).toBe(404);
  });

  it('reserves monthly usage atomically and rejects requests at the configured limit', async () => {
    const monthKey = new Date().toISOString().slice(0, 7);
    state.usage = { ownerUserId: OWNER, monthKey, testRunRequests: 1 };
    const reserved = await reserveMonthlyTestRun(OWNER, 2);
    expect(reserved.testRunRequests).toBe(2);
    await expect(reserveMonthlyTestRun(OWNER, 2)).rejects.toMatchObject({ status: 429, code: 'MONTHLY_TEST_RUN_LIMIT_REACHED' });
  });
});
