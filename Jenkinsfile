pipeline {
    agent any

    environment {
        APP_NAME       = 'nutech-kelompok1'
        DOCKER_IMAGE   = 'nutech/app'
        IMAGE_TAG      = "${env.BUILD_NUMBER}"
        REGISTRY_CRED  = 'dockerhub-credentials'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Test') {
            steps {
                dir('app/backend') {
                    sh 'npm ci && npm test'
                }
            }
        }

        stage('Build Docker Image') {
            steps {
                script {
                    sh "docker build -t ${DOCKER_IMAGE}:${IMAGE_TAG} -t ${DOCKER_IMAGE}:latest -f app/docker/Dockerfile.backend ./app/backend"
                }
            }
        }

        stage('Push Image') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: "${REGISTRY_CRED}",
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh 'echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin'
                    sh "docker push ${DOCKER_IMAGE}:${IMAGE_TAG}"
                    sh "docker push ${DOCKER_IMAGE}:latest"
                }
            }
        }

        stage('Deploy via Ansible') {
            steps {
                sh """
                    ansible-playbook -i ansible/inventory/staging.ini \
                        ansible/deploy.yml \
                        --extra-vars "app_image=${DOCKER_IMAGE}:${IMAGE_TAG}"
                """
            }
        }
    }

    post {
        success {
            echo "Pipeline ${APP_NAME} #${BUILD_NUMBER} berhasil!"
        }
        failure {
            echo "Pipeline ${APP_NAME} #${BUILD_NUMBER} gagal. Periksa log stage terkait."
        }
        always {
            cleanWs()
        }
    }
}
