# NuTech Digital — E-Commerce Target Application (DevSecOps Capstone)

Platform E-Commerce sederhana untuk **NuTech Digital** berbasis **React (Vite) + Express.js + PostgreSQL + Nginx**, dirancang siap diintegrasikan ke dalam pipeline DevSecOps (**Jenkins / GitHub Actions, SonarQube, Trivy, Prometheus & Grafana, ELK Stack, serta Kubernetes + Checkov/OPA**).

---

## Struktur Repository

```text
.
├── app/
│   ├── backend/          # REST API Express.js, JWT Auth, Prometheus /metrics, /health, Pino JSON logs
│   └── frontend/         # React + Vite SPA
├── docker/
│   ├── Dockerfile.backend
│   ├── Dockerfile.frontend
│   └── nginx/
│       └── nginx.conf    # Reverse proxy (/api -> backend, / -> frontend)
├── k8s/                  # Kubernetes manifests (Namespace, ConfigMap, Deployment, Service, PVC)
├── tests/
│   ├── unit/             # Unit tests (validators, auth middleware, env/db init)
│   └── integration/      # Integration tests (Supertest: health, metrics, auth, products, orders)
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Fitur Utama & Endpoint

### REST API & Autentikasi
- `POST /api/auth/register` — Registrasi user baru (password di-hash dengan `bcryptjs`, mengembalikan JWT).
- `POST /api/auth/login` — Login user dan menerbitkan JWT.
- `GET /api/auth/me` — Profil user aktif *(protected JWT)*.
- `GET /api/products` & `GET /api/products/:id` — Katalog produk dengan filter `?search=` dan `?category=`.
- `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` — Manajemen produk *(protected JWT)*.
- `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, `PUT /api/orders/:id`, `DELETE /api/orders/:id` — Manajemen order transaksional dengan pengecekan & pengurangan stok *(protected JWT)*.

### Observability & Logging
- `GET /health` — Mengembalikan `200 OK` beserta status koneksi PostgreSQL (`503` jika DB terputus).
- `GET /metrics` — Format Prometheus (`prom-client`) mencakup:
  - `http_requests_total` (request rate per method, route, status)
  - `http_errors_total` (error rate `4xx`/`5xx`)
  - `http_request_duration_seconds` (histogram latency untuk **p50 / p95 / p99**)
  - `http_active_connections` (gauge koneksi aktif)
- **Structured JSON Logging:** `pino` menulis log JSON (`INFO`, `WARN`, `ERROR`) langsung ke `stdout` (siap diambil Filebeat / Logstash).

---

## 1. Panduan Instalasi & Menjalankan Secara Lokal

### Prasyarat
- **Node.js 20+** dan **npm**
- **Docker** (untuk menjalankan database PostgreSQL tanpa instalasi manual)

### Langkah Setup
1. Salin `.env.example` menjadi `.env` di root project dan sesuaikan kredensialnya:
   ```bash
   cp .env.example .env
   ```
   Untuk menjalankan backend di host lokal (di luar Docker), pastikan `DB_HOST=localhost` dan `CORS_ORIGIN=http://localhost:5173`.
2. Jalankan PostgreSQL menggunakan **Docker** (ganti password sesuai `.env`):
   ```bash
   docker run -d \
     --name nutech-postgres \
     -e POSTGRES_DB=nutech_digital \
     -e POSTGRES_USER=nutech_user \
     -e POSTGRES_PASSWORD=change_this_strong_db_password \
     -p 5432:5432 \
     postgres:16.6-alpine
   ```
3. Install dependencies & jalankan Backend:
   ```bash
   cd app/backend
   npm install
   npm run dev
   ```
   Backend otomatis membuat tabel & data produk awal (`schema.sql`) dan berjalan di `http://localhost:5000`.
4. Install dependencies & jalankan Frontend (terminal terpisah):
   ```bash
   cd app/frontend
   npm install
   npm run dev
   ```
   Frontend berjalan di `http://localhost:5173` (dengan proxy `/api` ke `localhost:5000`).

---

## 2. Menjalankan Unit & Integration Test + Cek Coverage (LCOV)

Suite pengujian berada di `tests/unit/` dan `tests/integration/` menggunakan **Jest + Supertest** dengan threshold coverage minimal **70%**.

```bash
cd app/backend
npm install
npm test
```

Output laporan coverage dihasilkan di `app/backend/coverage/`:
- Ringkasan terminal (Statements, Branches, Functions, Lines)
- `app/backend/coverage/lcov.info` — siap dibaca oleh **SonarQube** (`sonar.javascript.lcov.reportPaths=app/backend/coverage/lcov.info`).

---

## 3. Menjalankan via Docker Compose

1. Siapkan file `.env` dari template:
   ```bash
   cp .env.example .env
   ```
   *(Pastikan `DB_HOST=db`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DB_USER`, `DB_PASSWORD`, dan `JWT_SECRET` sudah diisi di `.env`.)*
2. Build dan jalankan seluruh service (`db`, `backend`, `frontend`, `nginx`):
   ```bash
   docker compose up -d --build
   ```
3. Cek status health seluruh container:
   ```bash
   docker compose ps
   ```
   Tunggu hingga seluruh container berstatus **`healthy`**.
4. Verifikasi endpoint melalui Reverse Proxy Nginx (`http://localhost`):
   - Frontend: `http://localhost`
   - Healthcheck: `http://localhost/health`
   - Prometheus Metrics: `http://localhost/metrics`

---

## 4. Deploy ke Kubernetes (`k8s/`)

Manifest di folder `k8s/` sudah dikonfigurasi dengan `livenessProbe`, `readinessProbe`, `resources` (`requests` & `limits`), `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, dan `capabilities.drop: ["ALL"]` agar lolos pemeriksaan **Checkov & OPA**.

Sebelum melakukan `kubectl apply`, buat Secret terlebih dahulu agar tidak ada kredensial di Git:
```bash
kubectl apply -f k8s/namespace.yaml
kubectl create secret generic nutech-secrets \
  --namespace=nutech-digital \
  --from-literal=DB_USER=nutech_user \
  --from-literal=DB_PASSWORD='<strong-db-password>' \
  --from-literal=JWT_SECRET='<strong-random-jwt-secret>'
kubectl apply -f k8s/
```
