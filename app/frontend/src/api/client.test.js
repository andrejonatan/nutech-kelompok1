import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { origin: 'http://localhost' };

const {
  api,
  setAuthSession,
  clearAuthSession,
  getSavedUser,
} = await import('./client.js');

describe('frontend API client', () => {
  let calls = [];

  beforeEach(() => {
    calls = [];
    clearAuthSession();
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      };
    };
  });

  it('manages in-memory auth session safely', () => {
    assert.equal(getSavedUser(), null);

    setAuthSession('  jwt-token-123  ', { id: 1, name: 'Andre' });
    assert.deepEqual(getSavedUser(), { id: 1, name: 'Andre' });

    setAuthSession('   ', null);
    assert.equal(getSavedUser(), null);

    clearAuthSession();
    assert.equal(getSavedUser(), null);
  });

  it('sends Authorization header when token is set and calls all endpoints', async () => {
    setAuthSession('secret-jwt', { id: 1 });

    await api.register({ name: 'A', email: 'a@test.com', password: 'password' });
    await api.login({ email: 'a@test.com', password: 'password' });
    await api.getProducts('  laptop ', '  Electronics ');
    await api.getProducts();
    await api.createProduct({ name: 'Laptop' });
    await api.updateProduct(12, { name: 'Laptop Pro' });
    await api.deleteProduct(12);
    await api.getOrders();
    await api.createOrder({ productId: 12, quantity: 1 });
    await api.updateOrderStatus(5, 'paid');
    await api.deleteOrder(5);

    assert.equal(calls.length, 11);
    assert.equal(calls[0].options.headers.Authorization, 'Bearer secret-jwt');
    assert.equal(
      calls[2].url,
      'http://localhost/api/products?search=laptop&category=Electronics'
    );
    assert.equal(calls[3].url, 'http://localhost/api/products');
    assert.equal(calls[5].url, 'http://localhost/api/products/12');
    assert.equal(calls[9].url, 'http://localhost/api/orders/5');
  });

  it('rejects invalid resource IDs to prevent path traversal', async () => {
    await assert.rejects(() => api.deleteProduct('../admin'), /Invalid resource ID/);
    await assert.rejects(() => api.updateProduct(0, {}), /Invalid resource ID/);
    await assert.rejects(() => api.deleteOrder(-3), /Invalid resource ID/);
    assert.equal(calls.length, 0);
  });

  it('handles HTTP error responses with and without JSON body', async () => {
    globalThis.fetch = async () => ({
      ok: false,
      status: 400,
      json: async () => ({ error: 'Bad request payload' }),
    });
    await assert.rejects(() => api.getOrders(), /Bad request payload/);

    globalThis.fetch = async () => ({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('invalid json');
      },
    });
    await assert.rejects(() => api.getOrders(), /Request failed with status 502/);
  });
});
