# NuTech Kelompok 1 — DevOps Infrastructure & Observability

Repository infrastruktur DevOps untuk platform **NuTech Digital** (*Catatan: source code aplikasi lengkap tersedia di folder `../aplikasi_target/`*).

---

## 1. Arsitektur Sistem

- **Reverse Proxy:** Nginx (`nginx/nginx.conf`) meneruskan trafik HTTP (`:80`) ke container aplikasi (`app:3000`).
- **Application & Database:** Stack Docker Compose (`docker-compose.yml`) menjalankan `app`, `db` (PostgreSQL 16), `nginx`, dan `prometheus`.
- **Configuration Management & Deployment:** Ansible (`ansible/provision.yml` & `ansible/deploy.yml`) mengelola instalasi dependensi server dan deployment staging/production.
- **Monitoring & Alerting:** Prometheus (`monitoring/prometheus/`), Alertmanager (`monitoring/alertmanager/`), dan Grafana (`monitoring/grafana/` dengan dashboard 8 panel).
- **Centralized Logging:** ELK Stack (`monitoring/elk/`) menggunakan Filebeat, Logstash, Elasticsearch, dan Kibana.
- **CI/CD:** Jenkins Declarative Pipeline (`Jenkinsfile`).

Lihat detail lengkap & diagram alur di [docs/architecture.md](docs/architecture.md).

---

## 2. Cara Run Lokal

1. Pastikan **Docker** dan **Docker Compose** sudah terpasang.
2. Siapkan environment variable (`.env`) di root folder `nutech-kelompok1/`:
   ```bash
   POSTGRES_DB=nutech_digital
   POSTGRES_USER=nutech_user
   POSTGRES_PASSWORD=change_this_password
   JWT_SECRET=change_this_jwt_secret
   ```
3. *(Opsional)* Salin source code aplikasi dari `../aplikasi_target/app/backend` ke folder `app/`.
4. Jalankan stack utama:
   ```bash
   docker compose up -d --build
   ```
5. Jalankan stack ELK Logging (terpisah):
   ```bash
   docker compose -f monitoring/elk/docker-compose-elk.yml up -d
   ```

---

## 3. Cara Trigger Pipeline Jenkins

1. Pastikan Jenkins sudah memiliki plugin **Docker Pipeline**, **Git**, dan **Ansible** serta credential `dockerhub-credentials` yang terdaftar di *Manage Jenkins → Credentials*.
2. Buat item **Pipeline** baru di Jenkins dan arahkan ke repository ini (`Pipeline script from SCM` → `Jenkinsfile`).
3. **Trigger Otomatis:** Push commit ke branch `main` (dengan GitHub Webhook aktif menuju `http://<jenkins-host>:8080/github-webhook/`).
4. **Trigger Manual:** Buka job di dashboard Jenkins, lalu klik **Build Now**.
