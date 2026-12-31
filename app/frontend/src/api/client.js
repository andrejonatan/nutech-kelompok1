const RAW_API_BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

const ENDPOINTS = Object.freeze({
  REGISTER: '/auth/register',
  LOGIN: '/auth/login',
  PRODUCTS: '/products',
  ORDERS: '/orders',
});

let authToken = null;
let authUser = null;

function getToken() {
  return authToken;
}

export function setAuthSession(token, user) {
  authToken = typeof token === 'string' && token.trim() ? token.trim() : null;
  authUser = user && typeof user === 'object' ? { ...user } : null;
}

export function clearAuthSession() {
  authToken = null;
  authUser = null;
}

export function getSavedUser() {
  return authUser;
}

function parseResourceId(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error('Invalid resource ID');
  }
  return String(numericId);
}

function buildSafeUrl(endpoint, resourceId = null, query = null) {
  const baseUrl =
    RAW_API_BASE.startsWith('http://') || RAW_API_BASE.startsWith('https://')
      ? new URL(RAW_API_BASE)
      : new URL(RAW_API_BASE, globalThis.location.origin);

  const basePath = baseUrl.pathname.replace(/\/$/, '');
  const idSuffix =
    resourceId === null ? '' : `/${encodeURIComponent(parseResourceId(resourceId))}`;
  const targetUrl = new URL(`${basePath}${endpoint}${idSuffix}`, baseUrl.origin);

  if (targetUrl.origin !== baseUrl.origin || !targetUrl.pathname.startsWith(`${basePath}/`)) {
    throw new Error('Blocked unsafe API request URL');
  }

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === 'string' && value.trim()) {
        targetUrl.searchParams.set(key, value.trim());
      }
    }
  }

  return targetUrl.toString();
}

async function request(endpoint, options = {}, resourceId = null, query = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const safeUrl = buildSafeUrl(endpoint, resourceId, query);
  const response = await fetch(safeUrl, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const api = {
  register: (payload) =>
    request(ENDPOINTS.REGISTER, { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request(ENDPOINTS.LOGIN, { method: 'POST', body: JSON.stringify(payload) }),
  getProducts: (search = '', category = '') =>
    request(ENDPOINTS.PRODUCTS, {}, null, { search, category }),
  createProduct: (payload) =>
    request(ENDPOINTS.PRODUCTS, { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(ENDPOINTS.PRODUCTS, { method: 'PUT', body: JSON.stringify(payload) }, id),
  deleteProduct: (id) =>
    request(ENDPOINTS.PRODUCTS, { method: 'DELETE' }, id),
  getOrders: () => request(ENDPOINTS.ORDERS),
  createOrder: (payload) =>
    request(ENDPOINTS.ORDERS, { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderStatus: (id, status) =>
    request(ENDPOINTS.ORDERS, { method: 'PUT', body: JSON.stringify({ status }) }, id),
  deleteOrder: (id) =>
    request(ENDPOINTS.ORDERS, { method: 'DELETE' }, id),
};
