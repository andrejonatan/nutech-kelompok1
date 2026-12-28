const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { authenticateToken } = require('../../backend/src/middleware/authMiddleware');
const { AppError } = require('../../backend/src/utils/validators');

describe('Unit Tests: authenticateToken Middleware', () => {
  const originalSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  });

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  test('rejects missing Authorization header with 401', () => {
    const req = { headers: {} };
    const next = jest.fn();

    authenticateToken(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
  });

  test('rejects empty Bearer token with 401', () => {
    const req = { headers: { authorization: 'Bearer   ' } };
    const next = jest.fn();

    authenticateToken(req, {}, next);

    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(401);
  });

  test('returns 500 when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;
    const req = { headers: { authorization: 'Bearer some-token' } };
    const next = jest.fn();

    authenticateToken(req, {}, next);

    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(500);
  });

  test('rejects invalid JWT token with 401', () => {
    const req = { headers: { authorization: 'Bearer invalid.jwt.token' } };
    const next = jest.fn();

    authenticateToken(req, {}, next);

    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(401);
  });

  test('attaches decoded user on valid JWT token', () => {
    const payload = { id: 7, email: 'eng@nutech.id', name: 'Engineer', role: 'customer' };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const next = jest.fn();

    authenticateToken(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toEqual(payload);
  });
});
