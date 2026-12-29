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
        TRIVY_SEVERITY = "HIGH,CRITICAL"
        COMPOSE_FILE   = "docker-compose.yml"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git rev-parse --short HEAD'
            }
        }

        stage('Lint & Test') {
            parallel {
                stage('Backend Lint & Test') {
                    steps {
                        dir('app/backend') {
                            sh '''
                                npm ci --ignore-scripts
                                npm run lint --if-present
                                npm test --if-present
                            '''
                        }
                    }
                }
                stage('Frontend Lint & Test') {
                    steps {
                        dir('app/frontend') {
                            sh '''
                                npm ci --ignore-scripts
                                npm run lint --if-present
                                npm run build
                            '''
                        }
                    }
                }
            }
        }

        stage('Build Docker Images') {
            parallel {
                stage('Build Backend Image') {
                    steps {
                        sh """
                            docker build \
                              --target production \
                              -f app/docker/Dockerfile.backend \
                              -t ${BACKEND_IMAGE} \
                              ./app/backend
                        """
                    }
                }
                stage('Build Frontend Image') {
                    steps {
                        sh """
                            docker build \
                              --target production \
                              -f app/docker/Dockerfile.frontend \
                              -t ${FRONTEND_IMAGE} \
                              ./app/frontend
                        """
                    }
                }
            }
        }

        stage('Security Scan') {
            parallel {
                stage('SonarCloud Analysis') {
                    steps {
                        script {
                            if (env.SONAR_TOKEN) {
                                sh '''
                                    sonar-scanner \
                                      -Dsonar.projectKey=andrejonatan_nutech-kelompok1 \
                                      -Dsonar.sources=app/backend/src,app/frontend/src
                                '''
                            } else {
                                echo 'SONAR_TOKEN not configured on Jenkins agent; skipping CLI scan (handled by SonarCloud GitHub Action).'
                            }
                        }
                    }
                }
                stage('Trivy Image Scan') {
                    steps {
                        sh """
                            if command -v trivy >/dev/null 2>&1; then
                                trivy image --severity ${TRIVY_SEVERITY} --exit-code 0 ${BACKEND_IMAGE}
                                trivy image --severity ${TRIVY_SEVERITY} --exit-code 0 ${FRONTEND_IMAGE}
                            else
                                echo "Trivy not installed on agent; skipping local container scan."
                            fi
                        """
                    }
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
                sh """
                    docker compose -f ${COMPOSE_FILE} up -d --build
                    docker compose -f ${COMPOSE_FILE} ps
                """
            }
        }
    }

    post {
        always {
            sh '''
                docker image prune -f || true
            '''
        }
        success {
            echo "Pipeline succeeded for build #${env.BUILD_NUMBER}"
        }
        failure {
            echo "Pipeline failed for build #${env.BUILD_NUMBER}. Check stage logs."
        }
    }
}
