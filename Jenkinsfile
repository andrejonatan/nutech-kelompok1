pipeline {
    agent any

    options {
        timestamps()
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    parameters {
        string(name: 'STAGING_HEALTH_URL', defaultValue: 'http://localhost/nginx-health', description: 'Endpoint health check Staging')
        string(name: 'PROD_HEALTH_URL', defaultValue: 'http://localhost/nginx-health', description: 'Endpoint health check Production')
        string(name: 'PREVIOUS_IMAGE_TAG', defaultValue: 'previous', description: 'Tag image cadangan untuk rollback Production')
    }

    environment {
        BACKEND_IMAGE         = "nutech-backend:${env.BUILD_NUMBER}"
        FRONTEND_IMAGE        = "nutech-frontend:${env.BUILD_NUMBER}"
        BACKEND_IMAGE_LATEST  = 'nutech-backend:latest'
        FRONTEND_IMAGE_LATEST = 'nutech-frontend:latest'
        BACKEND_ROLLBACK_TAG  = "nutech-backend:${params.PREVIOUS_IMAGE_TAG ?: 'previous'}"
        FRONTEND_ROLLBACK_TAG = "nutech-frontend:${params.PREVIOUS_IMAGE_TAG ?: 'previous'}"
        STAGING_HEALTH_URL    = "${params.STAGING_HEALTH_URL ?: 'http://localhost/nginx-health'}"
        PROD_HEALTH_URL       = "${params.PROD_HEALTH_URL ?: 'http://localhost/nginx-health'}"
        TRIVY_SEVERITY        = 'HIGH,CRITICAL'
        MIN_COVERAGE          = '70'
        COMPOSE_FILE          = 'docker-compose.yml'
        ENFORCE_SAST          = 'false'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git rev-parse --short HEAD'
                sh 'mkdir -p reports'
            }
            post {
                failure {
                    echo "[FAILED] Stage Checkout gagal pada build #${env.BUILD_NUMBER}. Periksa koneksi repository dan konfigurasi branch."
                }
            }
        }

        stage('Build') {
            parallel {
                stage('Install & Build Backend') {
                    steps {
                        dir('app/backend') {
                            sh '''
                                npm ci --ignore-scripts
                                npm run lint --if-present
                            '''
                        }
                    }
                    post {
                        failure {
                            echo "[FAILED] Install/lint backend gagal pada build #${env.BUILD_NUMBER}."
                        }
                    }
                }
                stage('Install & Build Frontend') {
                    steps {
                        dir('app/frontend') {
                            sh '''
                                npm ci --ignore-scripts
                                npm run lint --if-present
                                npm run build
                            '''
                        }
                    }
                    post {
                        failure {
                            echo "[FAILED] Install/build frontend gagal pada build #${env.BUILD_NUMBER}."
                        }
                    }
                }
                stage('Build Docker Images') {
                    steps {
                        sh '''
                            docker build \
                              --target production \
                              -f app/docker/Dockerfile.backend \
                              -t "${BACKEND_IMAGE}" \
                              ./app/backend
                            docker build \
                              --target production \
                              -f app/docker/Dockerfile.frontend \
                              -t "${FRONTEND_IMAGE}" \
                              ./app/frontend
                        '''
                    }
                    post {
                        failure {
                            echo "[FAILED] Build Docker image production gagal pada build #${env.BUILD_NUMBER}."
                        }
                    }
                }
            }
            post {
                failure {
                    echo "[FAILED] Stage Build gagal pada build #${env.BUILD_NUMBER}. Hentikan proses sebelum masuk ke Unit Test."
                }
            }
        }

        stage('Unit Test') {
            steps {
                dir('app/backend') {
                    sh '''
                        NODE_ENV=test npm test
                        node -e '
                          const fs = require("fs");
                          const min = Number(process.env.MIN_COVERAGE || 70);
                          const summaryPath = "coverage/coverage-summary.json";
                          if (!fs.existsSync(summaryPath)) {
                            console.error("Coverage summary tidak ditemukan: " + summaryPath);
                            process.exit(1);
                          }
                          const total = JSON.parse(fs.readFileSync(summaryPath, "utf8")).total;
                          const metrics = ["lines", "statements", "functions", "branches"];
                          let failed = false;
                          for (const metric of metrics) {
                            const pct = Number(total[metric].pct);
                            console.log(metric + ": " + pct + "% (minimal " + min + "%)");
                            if (pct < min) failed = true;
                          }
                          if (failed) {
                            console.error("Coverage gate GAGAL: ada metrik di bawah " + min + "%");
                            process.exit(1);
                          }
                          console.log("Coverage gate LULUS (>= " + min + "%)");
                        '
                    '''
                }
            }
            post {
                failure {
                    echo "[FAILED] Stage Unit Test atau Coverage Gate (>= ${env.MIN_COVERAGE}%) gagal pada build #${env.BUILD_NUMBER}."
                }
            }
        }

        stage('SAST & Security Scan') {
            parallel {
                stage('SonarCloud SAST') {
                    steps {
                        script {
                            if (hasSecretCredential('sonar-token')) {
                                withCredentials([string(credentialsId: 'sonar-token', variable: 'SONAR_TOKEN')]) {
                                    sh '''
                                        sonar-scanner \
                                          -Dsonar.organization=andrejonatan \
                                          -Dsonar.projectKey=andrejonatan_nutech-kelompok1 \
                                          -Dsonar.sources=app/backend/src,app/frontend/src \
                                          -Dsonar.javascript.lcov.reportPaths=app/backend/coverage/lcov.info \
                                          -Dsonar.qualitygate.wait=true
                                    '''
                                }
                            } else if (env.ENFORCE_SAST == 'true') {
                                error 'Credential Jenkins "sonar-token" belum dikonfigurasi.'
                            } else {
                                echo 'Credential "sonar-token" belum diset di Jenkins; CLI scan dilewati (SAST otomatis aktif di SonarCloud GitHub App). Set ENFORCE_SAST=true untuk mewajibkan scan di Jenkins.'
                            }
                        }
                    }
                    post {
                        failure {
                            echo "[FAILED] SonarCloud SAST atau Quality Gate gagal pada build #${env.BUILD_NUMBER}."
                        }
                    }
                }
                stage('Trivy Image Scan') {
                    steps {
                        sh '''
                            mkdir -p reports
                            if command -v trivy >/dev/null 2>&1; then
                                trivy image --severity "${TRIVY_SEVERITY}" --ignore-unfixed --format table --output reports/trivy-backend.txt "${BACKEND_IMAGE}"
                                trivy image --severity "${TRIVY_SEVERITY}" --ignore-unfixed --format table --output reports/trivy-frontend.txt "${FRONTEND_IMAGE}"
                                cat reports/trivy-backend.txt
                                cat reports/trivy-frontend.txt
                            else
                                echo "Trivy belum terpasang pada Jenkins agent; pemindaian container dijalankan oleh GitHub Actions." | tee reports/trivy-backend.txt reports/trivy-frontend.txt
                            fi
                        '''
                    }
                    post {
                        failure {
                            echo "[FAILED] Trivy Image Scan gagal pada build #${env.BUILD_NUMBER}."
                        }
                    }
                }
            }
            post {
                failure {
                    echo "[FAILED] Stage SAST & Security Scan gagal pada build #${env.BUILD_NUMBER}. Deployment dibatalkan."
                }
            }
        }

        stage('Archive Artifacts') {
            steps {
                archiveArtifacts artifacts: 'app/backend/coverage/**,app/frontend/dist/**,reports/**', allowEmptyArchive: true, fingerprint: true
            }
            post {
                failure {
                    echo "[FAILED] Stage Archive Artifacts gagal pada build #${env.BUILD_NUMBER}."
                }
            }
        }

        stage('Deploy Staging') {
            when {
                anyOf {
                    branch 'develop'
                    branch 'main'
                }
            }
            steps {
                sh '''
                    if [ -f "ansible/inventory/staging.ini" ]; then
                        STAGING_INV="ansible/inventory/staging.ini"
                    elif [ -f "ansible/inventory/staging" ]; then
                        STAGING_INV="ansible/inventory/staging"
                    else
                        STAGING_INV="ansible/inventory.ini"
                    fi

                    if command -v ansible-playbook >/dev/null 2>&1; then
                        echo "Menjalankan Deploy Staging dengan Ansible (${STAGING_INV})..."
                        ansible-playbook ansible/deploy.yml -i "${STAGING_INV}" --extra-vars "env_name=staging app_image=${BACKEND_IMAGE}"
                    else
                        echo "ansible-playbook belum tersedia pada agent; fallback ke Docker Compose..."
                        docker compose -f "${COMPOSE_FILE}" up -d --build
                        docker compose -f "${COMPOSE_FILE}" ps
                    fi
                '''
            }
            post {
                failure {
                    echo "[FAILED] Stage Deploy Staging gagal pada build #${env.BUILD_NUMBER}."
                }
            }
        }

        stage('Health Check Staging') {
            when {
                anyOf {
                    branch 'develop'
                    branch 'main'
                }
            }
            steps {
                sh '''
                    attempt=1
                    max_attempts=3
                    delay=30
                    http_code="000"

                    while [ "$attempt" -le "$max_attempts" ]; do
                        echo "Health check Staging ${attempt}/${max_attempts}: GET ${STAGING_HEALTH_URL}"
                        http_code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 10 "${STAGING_HEALTH_URL}" 2>/dev/null) || http_code="000"
                        echo "Response HTTP status: ${http_code}"
                        if [ "$http_code" = "200" ]; then
                            echo "Health check Staging LULUS (HTTP 200)."
                            exit 0
                        fi
                        if [ "$attempt" -lt "$max_attempts" ]; then
                            echo "Belum HTTP 200. Menunggu ${delay} detik sebelum retry..."
                            sleep "$delay"
                        fi
                        attempt=$((attempt + 1))
                    done

                    echo "Health check Staging GAGAL setelah ${max_attempts} percobaan (status terakhir: HTTP ${http_code})."
                    exit 1
                '''
            }
            post {
                failure {
                    echo "[FAILED] Stage Health Check Staging gagal pada build #${env.BUILD_NUMBER} (response bukan HTTP 200 setelah 3x retry)."
                }
            }
        }

        stage('Production Gate') {
            when {
                branch 'main'
            }
            steps {
                timeout(time: 15, unit: 'MINUTES') {
                    input message: 'Approve deployment ke Production?', ok: 'Deploy ke Production'
                }
            }
            post {
                failure {
                    echo "[FAILED] Stage Production Gate gagal pada build #${env.BUILD_NUMBER}."
                }
                aborted {
                    echo "[ABORTED] Approval Production ditolak atau melewati batas waktu pada build #${env.BUILD_NUMBER}."
                }
            }
        }

        stage('Deploy Production') {
            when {
                branch 'main'
            }
            steps {
                script {
                    env.PROD_DEPLOY_FAILED = 'false'
                    catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
                        try {
                            sh '''
                                echo "Menyimpan image sebelumnya untuk kebutuhan rollback..."
                                docker image inspect "${BACKEND_IMAGE_LATEST}" >/dev/null 2>&1 && docker tag "${BACKEND_IMAGE_LATEST}" "${BACKEND_ROLLBACK_TAG}" || true
                                docker image inspect "${FRONTEND_IMAGE_LATEST}" >/dev/null 2>&1 && docker tag "${FRONTEND_IMAGE_LATEST}" "${FRONTEND_ROLLBACK_TAG}" || true

                                if [ -f "ansible/inventory/production.ini" ]; then
                                    PROD_INV="ansible/inventory/production.ini"
                                elif [ -f "ansible/inventory/production" ]; then
                                    PROD_INV="ansible/inventory/production"
                                else
                                    PROD_INV="ansible/inventory.ini"
                                fi

                                if command -v ansible-playbook >/dev/null 2>&1; then
                                    echo "Menjalankan Deploy Production dengan Ansible (${PROD_INV})..."
                                    ansible-playbook ansible/deploy.yml -i "${PROD_INV}" --extra-vars "env_name=production app_image=${BACKEND_IMAGE}"
                                else
                                    echo "ansible-playbook belum tersedia pada agent; fallback ke Docker Compose..."
                                    docker tag "${BACKEND_IMAGE}" "${BACKEND_IMAGE_LATEST}"
                                    docker tag "${FRONTEND_IMAGE}" "${FRONTEND_IMAGE_LATEST}"
                                    docker compose -f "${COMPOSE_FILE}" up -d
                                fi

                                attempt=1
                                max_attempts=3
                                delay=30
                                http_code="000"

                                while [ "$attempt" -le "$max_attempts" ]; do
                                    echo "Health check Production ${attempt}/${max_attempts}: GET ${PROD_HEALTH_URL}"
                                    http_code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 10 "${PROD_HEALTH_URL}" 2>/dev/null) || http_code="000"
                                    echo "Response HTTP status: ${http_code}"
                                    if [ "$http_code" = "200" ]; then
                                        echo "Health check Production LULUS (HTTP 200)."
                                        exit 0
                                    fi
                                    if [ "$attempt" -lt "$max_attempts" ]; then
                                        sleep "$delay"
                                    fi
                                    attempt=$((attempt + 1))
                                done

                                echo "Health check Production GAGAL (status terakhir: HTTP ${http_code})."
                                exit 1
                            '''
                        } catch (Exception err) {
                            env.PROD_DEPLOY_FAILED = 'true'
                            throw err
                        }
                    }
                }
            }
            post {
                failure {
                    echo "[FAILED] Stage Deploy Production gagal pada build #${env.BUILD_NUMBER}. Menyiapkan Rollback otomatis..."
                }
            }
        }

        stage('Rollback Production') {
            when {
                allOf {
                    branch 'main'
                    expression { env.PROD_DEPLOY_FAILED == 'true' }
                }
            }
            steps {
                sh '''
                    echo "Memulai rollback Production ke tag cadangan (${BACKEND_ROLLBACK_TAG} / ${FRONTEND_ROLLBACK_TAG})..."
                    if [ -f "ansible/inventory/production.ini" ]; then
                        PROD_INV="ansible/inventory/production.ini"
                    else
                        PROD_INV="ansible/inventory.ini"
                    fi

                    if docker image inspect "${BACKEND_ROLLBACK_TAG}" >/dev/null 2>&1; then
                        docker tag "${BACKEND_ROLLBACK_TAG}" "${BACKEND_IMAGE_LATEST}"
                        docker image inspect "${FRONTEND_ROLLBACK_TAG}" >/dev/null 2>&1 && docker tag "${FRONTEND_ROLLBACK_TAG}" "${FRONTEND_IMAGE_LATEST}" || true
                        if command -v ansible-playbook >/dev/null 2>&1; then
                            ansible-playbook ansible/deploy.yml -i "${PROD_INV}" --extra-vars "env_name=production app_image=${BACKEND_ROLLBACK_TAG}"
                        else
                            docker compose -f "${COMPOSE_FILE}" up -d
                        fi
                        echo "Rollback ke image sebelumnya selesai."
                    else
                        echo "Tag rollback (${BACKEND_ROLLBACK_TAG}) belum ditemukan pada host ini; lakukan pemeriksaan manual."
                    fi
                '''
            }
            post {
                failure {
                    echo "[FAILED] Stage Rollback Production gagal pada build #${env.BUILD_NUMBER}. Diperlukan intervensi manual segera."
                }
            }
        }
    }

    post {
        always {
            sh 'docker image prune -f || true'
        }
        success {
            echo "Pipeline CI/CD sukses untuk build #${env.BUILD_NUMBER}."
            script {
                sendBuildNotification('SUCCESS')
            }
        }
        failure {
            echo "Pipeline CI/CD gagal untuk build #${env.BUILD_NUMBER}. Periksa log stage yang gagal."
            script {
                sendBuildNotification('FAILURE')
            }
        }
    }
}

boolean hasSecretCredential(String credId) {
    try {
        withCredentials([string(credentialsId: credId, variable: 'CRED_CHECK')]) {
            return true
        }
    } catch (Exception err) {
        echo "Credential Jenkins '${credId}' belum ditemukan: ${err.getClass().getSimpleName()}"
        return false
    }
}

void sendBuildNotification(String status) {
    if (hasSecretCredential('notify-webhook-url')) {
        withCredentials([string(credentialsId: 'notify-webhook-url', variable: 'WEBHOOK_URL')]) {
            withEnv(["NOTIFY_STATUS=${status}"]) {
                sh '''
                    SAFE_JOB=$(printf "%s" "${JOB_NAME:-nutech-kelompok1}" | tr -d '"\\')
                    SAFE_BRANCH=$(printf "%s" "${BRANCH_NAME:-unknown}" | tr -d '"\\')
                    SAFE_URL=$(printf "%s" "${BUILD_URL:-}" | tr -d '"\\')
                    NOTIFY_MSG="[${NOTIFY_STATUS}] ${SAFE_JOB} #${BUILD_NUMBER} (branch: ${SAFE_BRANCH}) ${SAFE_URL}"

                    case "$WEBHOOK_URL" in
                        *discord*)
                            PAYLOAD="{\"content\":\"${NOTIFY_MSG}\"}"
                            ;;
                        *)
                            PAYLOAD="{\"text\":\"${NOTIFY_MSG}\"}"
                            ;;
                    esac

                    curl -sS -X POST -H "Content-Type: application/json" -d "${PAYLOAD}" "${WEBHOOK_URL}" >/dev/null \
                        && echo "Notifikasi webhook (${NOTIFY_STATUS}) terkirim." \
                        || echo "Gagal mengirim notifikasi webhook (periksa credential notify-webhook-url)."
                '''
            }
        }
    } else {
        echo "Credential 'notify-webhook-url' belum diset; notifikasi webhook (${status}) dilewati. Tambahkan Secret text 'notify-webhook-url' di Manage Jenkins > Credentials untuk mengaktifkan Discord/Slack."
    }
}