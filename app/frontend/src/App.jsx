import React, { useEffect, useState } from 'react';
import { api, clearAuthSession, getSavedUser, setAuthSession } from './api/client';

const formatIDR = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const EMPTY_PRODUCT = {
  name: '',
  category: 'Laptop',
  price: '',
  stock: '',
  description: '',
};

export default function App() {
  const [user, setUser] = useState(() => getSavedUser());
  const [tab, setTab] = useState('catalog');
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });

  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [editingProductId, setEditingProductId] = useState(null);

  const [orders, setOrders] = useState([]);
  const [buyQuantities, setBuyQuantities] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const notify = (type, text) => setFeedback({ type, text });

  const loadProducts = async () => {
    try {
      const data = await api.getProducts(search, categoryFilter);
      setProducts(data.products || []);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const loadOrders = async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    try {
      const data = await api.getOrders();
      setOrders(data.orders || []);
    } catch (err) {
      notify('error', err.message);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, [search, categoryFilter]);

  useEffect(() => {
    void loadOrders();
  }, [user]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const res =
        authMode === 'register'
          ? await api.register(authForm)
          : await api.login({ email: authForm.email, password: authForm.password });
      setAuthSession(res.token, res.user);
      setUser(res.user);
      setAuthForm({ name: '', email: '', password: '' });
      setTab('catalog');
      notify('success', `Selamat datang, ${res.user.name}!`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
    setOrders([]);
    setTab('catalog');
    notify('success', 'Anda telah keluar dari sesi.');
  };

  const handleBuyProduct = async (productId) => {
    if (!user) {
      setTab('auth');
      notify('error', 'Silakan login terlebih dahulu untuk membuat order.');
      return;
    }
    const qty = Number(buyQuantities[productId] || 1);
    try {
      await api.createOrder({ product_id: productId, quantity: qty });
      notify('success', 'Order berhasil dibuat!');
      await loadProducts();
      await loadOrders();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const payload = {
      name: productForm.name,
      category: productForm.category,
      price: Number(productForm.price),
      stock: Number(productForm.stock),
      description: productForm.description,
    };
    try {
      if (editingProductId) {
        await api.updateProduct(editingProductId, payload);
        notify('success', 'Produk berhasil diperbarui.');
      } else {
        await api.createProduct(payload);
        notify('success', 'Produk baru berhasil ditambahkan.');
      }
      setProductForm(EMPTY_PRODUCT);
      setEditingProductId(null);
      await loadProducts();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      await api.deleteProduct(id);
      notify('success', 'Produk berhasil dihapus.');
      await loadProducts();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleUpdateOrderStatus = async (orderId, status) => {
    try {
      await api.updateOrderStatus(orderId, status);
      notify('success', `Status order #${orderId} diubah menjadi ${status}.`);
      await loadOrders();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDeleteOrder = async (orderId) => {
    try {
      await api.deleteOrder(orderId);
      notify('success', `Order #${orderId} berhasil dihapus.`);
      await loadOrders();
    } catch (err) {
      notify('error', err.message);
    }
  };

  return (
    <div>
      <header className="navbar">
        <div className="brand">NuTech Digital Store</div>
        <nav className="nav-links">
          <button
            type="button"
            className={`nav-btn ${tab === 'catalog' ? 'active' : ''}`}
            onClick={() => setTab('catalog')}
          >
            Katalog Produk
          </button>
          {user && (
            <>
              <button
                type="button"
                className={`nav-btn ${tab === 'manage' ? 'active' : ''}`}
                onClick={() => setTab('manage')}
              >
                Kelola Produk
              </button>
              <button
                type="button"
                className={`nav-btn ${tab === 'orders' ? 'active' : ''}`}
                onClick={() => setTab('orders')}
              >
                Order Saya ({orders.length})
              </button>
              <button type="button" className="nav-btn" onClick={handleLogout}>
                Keluar ({user.name})
              </button>
            </>
          )}
          {!user && (
            <button
              type="button"
              className={`nav-btn ${tab === 'auth' ? 'active' : ''}`}
              onClick={() => setTab('auth')}
            >
              Login / Register
            </button>
          )}
        </nav>
      </header>

      <main className="container">
        {feedback.text && <div className={`alert ${feedback.type}`}>{feedback.text}</div>}

        {tab === 'auth' && !user && (
          <section className="card auth-box">
            <h2>{authMode === 'login' ? 'Login NuTech Digital' : 'Daftar Akun Baru'}</h2>
            <form onSubmit={handleAuthSubmit} className="stack">
              {authMode === 'register' && (
                <input
                  className="input"
                  type="text"
                  placeholder="Nama Lengkap"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  required
                />
              )}
              <input
                className="input"
                type="email"
                placeholder="Email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                required
              />
              <input
                className="input"
                type="password"
                placeholder="Password (min. 6 karakter)"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                required
              />
              <button type="submit" className="btn btn-primary">
                {authMode === 'login' ? 'Masuk' : 'Daftar'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              >
                {authMode === 'login' ? 'Belum punya akun? Register' : 'Sudah punya akun? Login'}
              </button>
            </form>
          </section>
        )}

        {tab === 'catalog' && (
          <section>
            <div className="card toolbar">
              <input
                className="input"
                type="text"
                placeholder="Cari produk digital..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">Semua Kategori</option>
                <option value="Laptop">Laptop</option>
                <option value="Monitor">Monitor</option>
                <option value="Accessories">Accessories</option>
                <option value="Networking">Networking</option>
                <option value="Storage">Storage</option>
              </select>
            </div>

            <div className="grid">
              {products.map((p) => (
                <article key={p.id} className="product-card">
                  <div>
                    <span className="badge">{p.category}</span>
                    <h3>{p.name}</h3>
                    <p>{p.description || 'Produk perangkat keras resmi NuTech Digital.'}</p>
                  </div>
                  <div>
                    <div className="price">{formatIDR(p.price)}</div>
                    <p>Stok tersedia: {p.stock}</p>
                    <div className="toolbar" style={{ marginBottom: 0 }}>
                      <input
                        className="input"
                        style={{ width: '75px' }}
                        type="number"
                        min="1"
                        max={Math.max(p.stock, 1)}
                        value={buyQuantities[p.id] || 1}
                        onChange={(e) =>
                          setBuyQuantities({ ...buyQuantities, [p.id]: e.target.value })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={p.stock < 1}
                        onClick={() => handleBuyProduct(p.id)}
                      >
                        {p.stock > 0 ? 'Beli Sekarang' : 'Stok Habis'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === 'manage' && user && (
          <section>
            <div className="card">
              <h2>{editingProductId ? 'Ubah Produk' : 'Tambah Produk Baru'}</h2>
              <form onSubmit={handleSaveProduct} className="stack">
                <div className="form-grid">
                  <input
                    className="input"
                    type="text"
                    placeholder="Nama Produk"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    required
                  />
                  <input
                    className="input"
                    type="text"
                    placeholder="Kategori (mis. Laptop)"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    required
                  />
                  <input
                    className="input"
                    type="number"
                    min="0"
                    placeholder="Harga (Rp)"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    required
                  />
                  <input
                    className="input"
                    type="number"
                    min="0"
                    placeholder="Stok"
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    required
                  />
                </div>
                <input
                  className="input"
                  type="text"
                  placeholder="Deskripsi singkat produk"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                />
                <div className="toolbar" style={{ marginBottom: 0 }}>
                  <button type="submit" className="btn btn-primary">
                    {editingProductId ? 'Simpan Perubahan' : 'Tambah Produk'}
                  </button>
                  {editingProductId && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setEditingProductId(null);
                        setProductForm(EMPTY_PRODUCT);
                      }}
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="card table-wrap">
              <h3>Daftar Produk</h3>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Nama</th>
                    <th>Kategori</th>
                    <th>Harga</th>
                    <th>Stok</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>{p.id}</td>
                      <td>{p.name}</td>
                      <td>{p.category}</td>
                      <td>{formatIDR(p.price)}</td>
                      <td>{p.stock}</td>
                      <td>
                        <div className="toolbar" style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                              setEditingProductId(p.id);
                              setProductForm({
                                name: p.name,
                                category: p.category,
                                price: String(p.price),
                                stock: String(p.stock),
                                description: p.description || '',
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => handleDeleteProduct(p.id)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'orders' && user && (
          <section className="card table-wrap">
            <h2>Riwayat & Manajemen Order</h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Produk</th>
                  <th>Jumlah</th>
                  <th>Total Harga</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>#{o.id}</td>
                    <td>{o.product_name}</td>
                    <td>{o.quantity}</td>
                    <td>{formatIDR(o.total_price)}</td>
                    <td>
                      <select
                        className="select"
                        value={o.status}
                        onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                      >
                        <option value="pending">pending</option>
                        <option value="processing">processing</option>
                        <option value="shipped">shipped</option>
                        <option value="completed">completed</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleDeleteOrder(o.id)}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}
