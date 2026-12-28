CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'customer',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category VARCHAR(80) NOT NULL,
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    image_url TEXT NOT NULL DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),
    status VARCHAR(30) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'shipped', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);

INSERT INTO products (name, description, category, price, stock, image_url)
SELECT * FROM (
    VALUES
        ('NuTech Cloud Laptop X14', 'Ultrabook 14 inci RAM 16GB SSD 512GB untuk engineer DevSecOps', 'Laptop', 12500000.00, 15, ''),
        ('NuTech Mechanical Keyboard K87', 'Keyboard mekanikal hot-swappable wireless dual-mode', 'Accessories', 850000.00, 40, ''),
        ('NuTech 4K Monitor 27"', 'Monitor IPS 4K USB-C Power Delivery 65W', 'Monitor', 4800000.00, 12, ''),
        ('NuTech Edge Router Pro', 'Router Wi-Fi 6 dengan firewall terintegrasi dan WireGuard VPN', 'Networking', 1950000.00, 20, ''),
        ('NuTech NVMe SSD 1TB', 'SSD PCIe Gen4 kecepatan baca hingga 7000 MB/s', 'Storage', 1450000.00, 35, '')
) AS seed(name, description, category, price, stock, image_url)
WHERE NOT EXISTS (SELECT 1 FROM products LIMIT 1);
