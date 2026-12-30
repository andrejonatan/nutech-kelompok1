# Security Scanning & Hardening Report — NuTech Digital E-Commerce (`nutech-kelompok1`)

**Divisi:** Security & Scanning  
**Branch:** `feature/security-scan` (target PR: `develop`)  
**Tanggal Pengujian:** 30 Desember 2026  

---

## 1. Ringkasan Cakupan & Tools Keamanan

| Layer Keamanan | Tool | Target | Status |
| :--- | :--- | :--- | :--- |
| **SAST** | SonarCloud | Source code repository (otomatis di setiap PR) | Passed (0 issues, 0 hotspots) |
| **Container Image Scan** | Trivy (`aquasec/trivy`) | `nutech-kelompok1-app`, `nutech-kelompok1-frontend` | Executed (`--severity HIGH,CRITICAL`) |
| **FS, Secret & IaC Scan** | Trivy FS | Seluruh repositori (`vuln,secret,misconfig`) | Executed |
| **SCA / Dependency Audit** | `npm audit --omit=dev` | `app/backend` & `app/frontend` | Executed |
| **DAST & Header Audit** | OWASP ZAP Baseline (`ghcr.io/zaproxy/zaproxy`) | `http://nginx` (via Docker network) | **FAIL-NEW: 0, WARN-NEW: 5, PASS: 63** |

---

## 2. Perbandingan Hasil OWASP ZAP Baseline (*Before vs After Hardening*)

| Metrik | Before Hardening | After Hardening | Perubahan |
| :--- | :---: | :---: | :---: |
| `FAIL-NEW` | 0 | 0 | Tetap 0 |
| `WARN-NEW` | 10 | **5** | **-5 temuan (50% berkurang)** |
| `PASS` | 58 | **63** | **+5 pengecekan lolos** |

### Temuan yang Berhasil Dimediasi (`nginx/nginx.conf`)
| Kode ZAP | Temuan | Tindakan Hardening | Status |
| :--- | :--- | :--- | :--- |
| `10036` | Server Leaks Version Information | Menambahkan `server_tokens off;` | **Fixed** |
| `20020` | nginx Version with Known Vulnerabilities | Menyembunyikan versi Nginx via `server_tokens off;` | **Mitigated** |
| `10020` | Missing Anti-clickjacking Header | Menambahkan `X-Frame-Options "SAMEORIGIN" always;` | **Fixed** |
| `10021` | X-Content-Type-Options Header Missing | Menambahkan `X-Content-Type-Options "nosniff" always;` | **Fixed** |
| `10038` | Content Security Policy (CSP) Header Not Set | Menambahkan `Content-Security-Policy` untuk SPA Vite | **Fixed** |
| `10063` | Permissions Policy Header Not Set | Menambahkan `Permissions-Policy "geolocation=(), microphone=(), camera=()"` | **Fixed** |
| - | API Response Caching Risk | Menambahkan `Cache-Control "no-store, no-cache, must-revalidate"` pada `/api/` | **Hardened** |

---

## 3. Catatan Sisa Temuan (*Residual Risk & Informational*)

| Kode ZAP | Temuan | Analisis & Alasan Diterima |
| :--- | :--- | :--- |
| `10009` | In Page Banner Information Leak (404) | Muncul hanya pada halaman 404 default (`robots.txt`/`sitemap.xml`) tanpa mengungkap versi Nginx. Risiko sangat rendah. |
| `10049` | Storable and Cacheable Content | Wajar untuk aset statis frontend (`*.css`, `*.js`) demi performa. Endpoint `/api/` sudah diproteksi `no-store`. |
| `10055` | CSP: Failure to Define Directive with No Fallback | Informational terkait direktif CSP lanjutan; kebijakan utama (`default-src 'self'`, `frame-ancestors 'self'`) sudah aktif. |
| `10109` | Modern Web Application | Penanda informasional dari ZAP bahwa aplikasi menggunakan SPA modern (Vite), bukan celah keamanan. |
| `90004` | Cross-Origin-Embedder-Policy Missing | Header `COEP: require-corp` sengaja tidak dipaksa agar tidak memblokir aset eksternal (font/gambar HTTPS). |

---

## 4. Kontrol Keamanan Tambahan yang Sudah Aktif
- **Isolasi Jaringan:** `nutech-db` (`:5432`), `nutech-app` (`:3000`), dan `nutech-frontend` (`:8080`) tidak diekspos ke host; seluruh trafik publik melewati `nutech-nginx` (`:80`).
- **Least Privilege:** Container backend & frontend berjalan menggunakan user non-root.
- **Secret Management:** Tidak ada kredensial hardcoded di repositori; seluruh secret disimpan di `.env` yang masuk `.gitignore`.
- **Monitoring:** `GF_USERS_ALLOW_SIGN_UP=false` di Grafana dengan kredensial berbasis environment variable.