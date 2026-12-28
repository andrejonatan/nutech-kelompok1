const crypto = require('crypto');

jest.mock('../../backend/src/db/pool', () => ({
  query: jest.fn(),
  getPool: jest.fn(),
  closePool: jest.fn(),
}));

const pool = require('../../backend/src/db/pool');
const { getEnvConfig, validateRequiredSecrets } = require('../../backend/src/config/env');
const { initDatabase } = require('../../backend/src/db/initDb');

describe('Unit Tests: Env Config & Database Init', () => {
  const snapshot = { ...process.env };

  afterEach(() => {
    process.env = { ...snapshot };
  });

  test('validateRequiredSecrets throws when required secrets are absent', () => {
    delete process.env.JWT_SECRET;
    delete process.env.DB_USER;
    delete process.env.DB_PASSWORD;

    expect(() => validateRequiredSecrets()).toThrow(/Missing required environment variables/);
  });

  test('validateRequiredSecrets returns config when environment variables are provided', () => {
    process.env.JWT_SECRET = crypto.randomBytes(24).toString('hex');
    process.env.DB_USER = 'nutech_user';
    process.env.DB_PASSWORD = crypto.randomBytes(12).toString('hex');
    process.env.PORT = '5500';

    const cfg = validateRequiredSecrets();
    expect(cfg.port).toBe(5500);
    expect(cfg.db.user).toBe('nutech_user');
    expect(getEnvConfig().jwt.secret).toBe(process.env.JWT_SECRET);
  });

  test('initDatabase retries on transient error and succeeds', async () => {
    pool.query
      .mockRejectedValueOnce(new Error('DB starting up'))
      .mockResolvedValueOnce({ rows: [] });

    await expect(initDatabase(2, 10)).resolves.toBeUndefined();
    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  test('initDatabase throws after exhausting all retries', async () => {
    pool.query.mockRejectedValue(new Error('Connection refused'));

    await expect(initDatabase(2, 10)).rejects.toThrow('Connection refused');
    expect(pool.query).toHaveBeenCalledTimes(2);
  });
});
