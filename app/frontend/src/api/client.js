const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

function getToken() {
  return localStorage.getItem('nutech_token');
}

export function setAuthSession(token, user) {
  localStorage.setItem('nutech_token', token);
  localStorage.setItem('nutech_user', JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem('nutech_token');
  localStorage.removeItem('nutech_user');
}

export function getSavedUser() {
  const raw = localStorage.getItem('nutech_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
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
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getProducts: (search = '', category = '') => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category.trim()) params.set('category', category.trim());
    const qs = params.toString();
    return request(`/products${qs ? `?${qs}` : ''}`);
  },
  createProduct: (payload) => request('/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) => request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  getOrders: () => request('/orders'),
  createOrder: (payload) => request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderStatus: (id, status) => request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
  deleteOrder: (id) => request(`/orders/${id}`, { method: 'DELETE' }),
};
