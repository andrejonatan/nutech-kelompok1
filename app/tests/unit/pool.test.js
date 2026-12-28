const mockQuery = jest.fn();
const mockEnd = jest.fn();
const mockOn = jest.fn();

jest.mock('pg', () => ({
  Pool: jest.fn(() => ({
    query: mockQuery,
    end: mockEnd,
    on: mockOn,
  })),
}));

const { Pool } = require('pg');
const { getPool, query, closePool } = require('../../backend/src/db/pool');

describe('Unit Tests: PostgreSQL Pool Wrapper', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockEnd.mockReset();
    mockOn.mockReset();
  });

  test('getPool creates singleton Pool, executes query, and closes cleanly', async () => {
    process.env.DB_USER = 'tester';
    process.env.DB_PASSWORD = 'ephemeral_test_value';

    const p1 = getPool();
    const p2 = getPool();
    expect(p1).toBe(p2);
    expect(Pool).toHaveBeenCalledTimes(1);
    expect(mockOn).toHaveBeenCalledWith('error', expect.any(Function));

    // Trigger registered error handler callback to ensure it logs without throwing
    const errorHandler = mockOn.mock.calls[0][1];
    expect(() => errorHandler(new Error('Simulated idle client error'))).not.toThrow();

    mockQuery.mockResolvedValueOnce({ rows: [{ ok: 1 }] });
    const res = await query('SELECT 1 AS ok');
    expect(res.rows[0].ok).toBe(1);

    mockEnd.mockResolvedValueOnce();
    await closePool();
    expect(mockEnd).toHaveBeenCalledTimes(1);

    // Calling closePool again is a safe no-op
    await closePool();
    expect(mockEnd).toHaveBeenCalledTimes(1);
  });
});
