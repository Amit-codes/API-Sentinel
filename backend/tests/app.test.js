import request from 'supertest';
import session from 'express-session';
import { jest } from '@jest/globals';

// The app validates its configuration at import time. These non-secret values
// keep route tests independent from a local .env file and external services.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/api-sentinel-test';
process.env.SESSION_SECRET = 'api-sentinel-test-session-secret-32';
process.env.GITHUB_CLIENT_ID = 'test-client-id';
process.env.GITHUB_CLIENT_SECRET = 'test-client-secret';
process.env.WEB_ORIGIN = 'http://localhost:5173';

jest.unstable_mockModule('connect-mongo', () => ({
  default: { create: () => new session.MemoryStore() },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('API app', () => {
  it('reports a degraded health state when MongoDB is disconnected', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      data: { status: 'degraded', database: 'disconnected' },
    });
  });

  it('returns the standard not-found response for unknown routes', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Route not found',
    });
  });

  it('does not expose the Express fingerprint header', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
