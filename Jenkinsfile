pipeline {
    agent any

    options {
        timestamps()
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        BACKEND_IMAGE  = "nutech-backend:${env.BUILD_NUMBER}"
        FRONTEND_IMAGE = "nutech-frontend:${env.BUILD_NUMBER}"
        TRIVY_SEVERITY = 'HIGH,CRITICAL'
        MIN_COVERAGE   = '70'
        COMPOSE_FILE   = 'docker-compose.yml'
        ENFORCE_SAST   = 'false'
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
                            def hasSonarCredential = false
                            try {
                                withCredentials([string(credentialsId: 'sonar-token', variable: 'SONAR_CHECK')]) {
                                    hasSonarCredential = true
                                }
                            } catch (Exception ignored) {
                                hasSonarCredential = false
                            }

                            if (hasSonarCredential) {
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

        stage('Deploy') {
            when {
                anyOf {
                    branch 'develop'
                    branch 'main'
                }
            }
            steps {
                sh '''
                    docker compose -f "${COMPOSE_FILE}" up -d --build
                    docker compose -f "${COMPOSE_FILE}" ps
                '''
            }
            post {
                failure {
                    echo "[FAILED] Stage Deploy gagal pada build #${env.BUILD_NUMBER}."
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
        }
        failure {
            echo "Pipeline CI/CD gagal untuk build #${env.BUILD_NUMBER}. Periksa log stage yang gagal."
        }
    }
}