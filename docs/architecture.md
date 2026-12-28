# Arsitektur Sistem — NuTech Kelompok 1

## 1. Gambaran Umum
Proyek ini mengimplementasikan arsitektur **DevOps & Observability End-to-End** untuk aplikasi **NuTech Digital** dengan komponen utama:
- **CI/CD Pipeline:** Jenkins (`Jenkinsfile`) melakukan Build, Unit/Integration Test, Docker Image Build & Push, serta Automated Deployment via Ansible.
- **Configuration Management:** Ansible (`ansible/provision.yml` dan `ansible/deploy.yml`) untuk provisioning server dan deployment container.
- **Reverse Proxy & Web Server:** Nginx (`nginx/nginx.conf`) sebagai entry point HTTP port 80 menuju service `app`.
- **Monitoring & Alerting:** Prometheus (`monitoring/prometheus/`), Alertmanager (`monitoring/alertmanager/`), dan Grafana 8-panel dashboard (`monitoring/grafana/`).
- **Centralized Logging:** ELK Stack (`monitoring/elk/`) dengan Filebeat mengumpulkan log container ke Logstash & Elasticsearch/Kibana.

## 2. Diagram Alur Arsitektur

```mermaid
flowchart LR
    Dev[Developer / GitHub] -->|Webhook| Jenkins[Jenkins CI/CD]
    Jenkins -->|Build & Push| Registry[Container Registry]
    Jenkins -->|Ansible Playbook| Server[Target Server]

    User[End User] -->|HTTP :80| Nginx[Nginx Reverse Proxy]
    Nginx -->|/ & /api| App[NuTech App :5000]
    App -->|SQL| DB[(PostgreSQL :5432)]

    Prometheus[Prometheus :9090] -->|Scrape /metrics| App
    Prometheus -->|Trigger Alerts| Alertmanager[Alertmanager :9093]
    Grafana[Grafana :3000] -->|Query| Prometheus

    App -->|stdout JSON| Filebeat[Filebeat]
    Filebeat --> Logstash[Logstash :5044]
    Logstash --> ES[(Elasticsearch :9200)]
    Kibana[Kibana :5601] --> ES
```
