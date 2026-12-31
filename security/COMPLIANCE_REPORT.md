\# Secrets Management \& Compliance as Code Report



\- \*\*Project:\*\* NuTech Digital E-Commerce (`nutech-kelompok1`)

\- \*\*Divisi:\*\* Secrets \& Compliance

\- \*\*Branch:\*\* `feature/secrets-compliance` (target PR: `develop`)

\- \*\*Tanggal Audit:\*\* 31 Desember 2026



\---



\## 1. Ringkasan Eksekutif



| Pilar Keamanan | Tool / Standar | Status | Hasil Utama |

|---|---|---|---|

| Compliance as Code (Dockerfile) | OPA / Conftest | \*\*PASS\*\* | 20/20 checks passed (`0 failures`) |

| Compliance as Code (Compose) | OPA / Conftest | \*\*PASS\*\* | 10/10 checks passed (`0 failures`) |

| Rego Unit Testing | `opa test --coverage` | \*\*PASS\*\* | 100% coverage (`189/189` lines) |

| Secret Scanning \& Pre-commit | GitLeaks (`v8.21.2`) | \*\*PASS\*\* | 11 commits scanned, `no leaks found` |

| Ansible Vault Audit | AES256 Check | \*\*ACTION REQUIRED\*\* | `ansible/group\_vars/vault.yml` masih berupa template (belum dienkripsi) |

| GitHub Secrets Inventory | Audit `.env` \& CI/CD | \*\*DOCUMENTED\*\* | Daftar kredensial wajib siap dikoordinasikan dengan Repo Owner |



\---



\## 2. Compliance as Code (OPA / Conftest)



Policy disimpan di folder `policy/` menggunakan sintaks \*\*Rego v1\*\* dengan \*type guard\* (`is\_array(input)` dan `is\_object(input.services)`) agar evaluasi Dockerfile dan Docker Compose tidak saling bertabrakan.



\### Aturan yang Ditegakkan

\- \*\*`policy/dockerfile.rego`\*\*:

&#x20; 1. Melarang tag `:latest` pada instruksi `FROM`.

&#x20; 2. Mewajibkan tag versi eksplisit pada `FROM` (kecuali `scratch`).

&#x20; 3. Mewajibkan user non-root (eksplisit `USER` non-root atau base image `unprivileged`).

&#x20; 4. Melarang `USER root` / `USER 0`.

&#x20; 5. Mewajibkan instruksi `HEALTHCHECK`.

&#x20; 6. Melarang instruksi `ADD` (wajib gunakan `COPY`).

\- \*\*`policy/compose.rego`\*\*:

&#x20; 1. Melarang service `db` dan `app` mengekspos `ports` langsung ke host.

&#x20; 2. Mewajibkan setiap service memiliki `healthcheck`.

&#x20; 3. Mewajibkan setiap service memiliki `restart` policy.

&#x20; 4. Melarang mode `privileged: true`.



\### Hasil Pengujian

```text

\# OPA Unit Test + Coverage

covered\_lines: 189 | not\_covered\_lines: 0 | coverage: 100%



\# Conftest - app/docker/Dockerfile.backend \& app/docker/Dockerfile.frontend

20 tests, 20 passed, 0 warnings, 0 failures, 0 exceptions



\# Conftest - docker-compose.yml

10 tests, 10 passed, 0 warnings, 0 failures, 0 exceptions


---
## 7. Aktivasi Pre-Commit Hook Lokal
```bash
pip install pre-commit
pre-commit install
pre-commit run --all-files
```
