const crypto = require('crypto');
const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../../backend/src/db/pool', () => ({
  query: jest.fn(),
  getPool: jest.fn(),
  closePool: jest.fn(),
}));

const pool = require('../../backend/src/db/pool');
const { createApp } = require('../../backend/src/app');

describe('Integration Tests: /api/products and /api/orders', () => {
  let app;
  let authToken;

  beforeAll(() => {
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    app = createApp();
    authToken = jwt.sign(
      { id: 10, email: 'buyer@nutech.id', name: 'Buyer', role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  test('GET /api/products supports search and category filtering', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'NuTech Laptop', category: 'Laptop', price: 12500000, stock: 5 }],
    });

    const res = await request(app).get('/api/products?search=Laptop&category=Laptop');

    expect(res.statusCode).toBe(200);
    expect(res.body.products).toHaveLength(1);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('ILIKE'),
      ['%Laptop%', 'Laptop']
    );
  });

  test('GET /api/products/:id returns product or 404 when missing', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'NuTech SSD' }] });
    const okRes = await request(app).get('/api/products/1');
    expect(okRes.statusCode).toBe(200);

    pool.query.mockResolvedValueOnce({ rows: [] });
    const missingRes = await request(app).get('/api/products/999');
    expect(missingRes.statusCode).toBe(404);
  });

  test('POST, PUT, DELETE /api/products enforce JWT and handle FK conflicts', async () => {
    const unauth = await request(app)
      .post('/api/products')
      .send({ name: 'Mouse', category: 'Accessories', price: 250000, stock: 10 });
    expect(unauth.statusCode).toBe(401);

    pool.query.mockResolvedValueOnce({
      rows: [{ id: 11, name: 'Mouse', category: 'Accessories', price: 250000, stock: 10 }],
    });
    const created = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Mouse', category: 'Accessories', price: 250000, stock: 10 });
    expect(created.statusCode).toBe(201);

    pool.query.mockResolvedValueOnce({
      rows: [{ id: 11, name: 'Mouse Pro', category: 'Accessories', price: 350000, stock: 8 }],
    });
    const updated = await request(app)
      .put('/api/products/11')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Mouse Pro', category: 'Accessories', price: 350000, stock: 8 });
    expect(updated.statusCode).toBe(200);

    const fkError = new Error('violates foreign key');
    fkError.code = '23503';
    pool.query.mockRejectedValueOnce(fkError);
    const conflict = await request(app)
      .delete('/api/products/11')
      .set('Authorization', `Bearer ${authToken}`);
    expect(conflict.statusCode).toBe(409);

    pool.query.mockResolvedValueOnce({ rows: [{ id: 11 }] });
    const deleted = await request(app)
      .delete('/api/products/11')
      .set('Authorization', `Bearer ${authToken}`);
    expect(deleted.statusCode).toBe(200);
  });

  test('POST /api/orders runs DB transaction, deducts stock, and rejects insufficient stock', async () => {
    const mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    pool.getPool.mockReturnValue({ connect: jest.fn().mockResolvedValue(mockClient) });

    // 1. Successful transactional order
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, name: 'NuTech SSD', price: 1000000, stock: 5 }] })
      .mockResolvedValueOnce({}) // UPDATE stock
      .mockResolvedValueOnce({
        rows: [{ id: 21, user_id: 10, product_id: 1, quantity: 2, total_price: 2000000, status: 'pending' }],
      })
      .mockResolvedValueOnce({}); // COMMIT

    const okOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ product_id: 1, quantity: 2 });

    expect(okOrder.statusCode).toBe(201);
    expect(okOrder.body.order.total_price).toBe(2000000);
    expect(mockClient.release).toHaveBeenCalledTimes(1);

    // 2. Insufficient stock -> ROLLBACK + 409
    mockClient.query.mockReset();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, name: 'NuTech SSD', price: 1000000, stock: 1 }] })
      .mockResolvedValueOnce({}); // ROLLBACK

    const noStockOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ product_id: 1, quantity: 5 });

    expect(noStockOrder.statusCode).toBe(409);
    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.release).toHaveBeenCalledTimes(2);
  });

  test('GET, PUT, DELETE /api/orders operate on authenticated user orders', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 21, product_name: 'NuTech SSD', quantity: 2, total_price: 2000000, status: 'pending' }],
    });
    const listRes = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.orders).toHaveLength(1);

    pool.query.mockResolvedValueOnce({
      rows: [{ id: 21, status: 'shipped' }],
    });
    const putRes = await request(app)
      .put('/api/orders/21')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'shipped' });
    expect(putRes.statusCode).toBe(200);

    const badStatusRes = await request(app)
      .put('/api/orders/21')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'unknown_status' });
    expect(badStatusRes.statusCode).toBe(400);

    pool.query.mockResolvedValueOnce({ rows: [{ id: 21 }] });
    const delRes = await request(app)
      .delete('/api/orders/21')
      .set('Authorization', `Bearer ${authToken}`);
    expect(delRes.statusCode).toBe(200);
  });
});
