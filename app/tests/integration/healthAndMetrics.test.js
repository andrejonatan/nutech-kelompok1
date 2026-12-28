const crypto = require('crypto');
const request = require('supertest');

jest.mock('../../backend/src/db/pool', () => ({
  query: jest.fn(),
  getPool: jest.fn(),
  closePool: jest.fn(),
}));

const pool = require('../../backend/src/db/pool');
const { createApp } = require('../../backend/src/app');

describe('Integration Tests: Observability (/health, /metrics) & Error Handling', () => {
  let app;

  beforeAll(() => {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    process.env.CORS_ORIGIN = 'http://localhost';
    app = createApp();
  });

  test('GET /health returns 200 OK when PostgreSQL responds', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ok: 1 }] });

    const res = await request(app).get('/health');

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.body.service).toBe('nutech-digital-backend');
  });

  test('GET /health returns 503 when PostgreSQL is unreachable', async () => {
    pool.query.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const res = await request(app).get('/health');

    expect(res.statusCode).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.database).toBe('disconnected');
  });

  test('GET /metrics exposes Prometheus metrics for rate, 4xx/5xx errors, histogram, and active connections', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ok: 1 }] });
    await request(app).get('/health');
    await request(app).get('/api/unknown-route');

    const res = await request(app).get('/metrics');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toContain('http_requests_total');
    expect(res.text).toContain('http_errors_total');
    expect(res.text).toContain('http_request_duration_seconds_bucket');
    expect(res.text).toContain('http_active_connections');
  });

  test('returns 404 JSON on unknown route and 400 on malformed JSON body', async () => {
    const notFoundRes = await request(app).get('/api/does-not-exist');
    expect(notFoundRes.statusCode).toBe(404);
    expect(notFoundRes.body.error).toContain('Route not found');

    const badJsonRes = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{broken_json');
    expect(badJsonRes.statusCode).toBe(400);
  });
});
