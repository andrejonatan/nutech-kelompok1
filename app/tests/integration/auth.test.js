const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcryptjs');

jest.mock('../../backend/src/db/pool', () => ({
  query: jest.fn(),
  getPool: jest.fn(),
  closePool: jest.fn(),
}));

const pool = require('../../backend/src/db/pool');
const { createApp } = require('../../backend/src/app');

describe('Integration Tests: /api/auth', () => {
  let app;

  beforeAll(() => {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    app = createApp();
  });

  test('POST /api/auth/register creates user with hashed password and returns JWT', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: 'Andrean',
            email: 'andrean@nutech.id',
            role: 'customer',
            created_at: new Date().toISOString(),
          },
        ],
      });

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Andrean',
        email: 'Andrean@nutech.id',
        password: 'StrongPassword123',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('andrean@nutech.id');
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test('POST /api/auth/register rejects duplicate email (409) and short password (400)', async () => {
    const shortRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@nutech.id', password: '123' });
    expect(shortRes.statusCode).toBe(400);

    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@nutech.id', password: 'ValidPassword123' });
    expect(dupRes.statusCode).toBe(409);
  });

  test('POST /api/auth/login returns JWT on valid credentials and 401 on invalid password', async () => {
    const password = 'ValidLoginPass99';
    const hash = await bcrypt.hash(password, 4);

    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 2,
          name: 'Deni',
          email: 'deni@nutech.id',
          password_hash: hash,
          role: 'customer',
          created_at: new Date().toISOString(),
        },
      ],
    });

    const okRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'deni@nutech.id', password });

    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.token).toBeTruthy();

    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 2,
          name: 'Deni',
          email: 'deni@nutech.id',
          password_hash: hash,
          role: 'customer',
        },
      ],
    });

    const badRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'deni@nutech.id', password: 'WrongPassword!' });

    expect(badRes.statusCode).toBe(401);
  });

  test('GET /api/auth/me requires valid JWT and returns user profile', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.statusCode).toBe(401);

    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ id: 5, name: 'User5', email: 'u5@nutech.id', role: 'customer' }],
      });

    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'User5', email: 'u5@nutech.id', password: 'Password123' });

    pool.query.mockResolvedValueOnce({
      rows: [{ id: 5, name: 'User5', email: 'u5@nutech.id', role: 'customer' }],
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);

    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe('u5@nutech.id');
  });
});
