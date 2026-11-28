pipeline {
  agent any

  triggers {
    pollSCM('* * * * *')
  }

  environment {
    APP_IMAGE_NAME = 'devops-demo-app'
    APP_VERSION    = "1.0.${env.BUILD_NUMBER}"
    K8S_NAMESPACE  = 'devops-app'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Unit Test') {
      steps {
        sh '''
          docker build --target test -t "${APP_IMAGE_NAME}:test-${BUILD_NUMBER}" ./app
        '''
      }
    }

    stage('Build & Push Docker Image') {
      steps {
        withCredentials([usernamePassword(
          credentialsId: 'dockerhub-creds',
          usernameVariable: 'DOCKERHUB_USER',
          passwordVariable: 'DOCKERHUB_PASS'
        )]) {
          sh '''
            IMAGE_REPO="${DOCKERHUB_USER}/${APP_IMAGE_NAME}"

            docker build --target production \
              --build-arg APP_VERSION="${APP_VERSION}" \
              -t "${IMAGE_REPO}:${APP_VERSION}" \
              -t "${IMAGE_REPO}:latest" \
              ./app

            echo "${DOCKERHUB_PASS}" | docker login -u "${DOCKERHUB_USER}" --password-stdin
            docker push "${IMAGE_REPO}:${APP_VERSION}"
            docker push "${IMAGE_REPO}:latest"
          '''
        }
      }
    }

    stage('Deploy to Kubernetes') {
      steps {
        withCredentials([
          usernamePassword(
            credentialsId: 'dockerhub-creds',
            usernameVariable: 'DOCKERHUB_USER',
            passwordVariable: 'DOCKERHUB_PASS'
          ),
          file(
            credentialsId: 'kubeconfig-kind',
            variable: 'KUBECONFIG'
          )
        ]) {
          sh '''
            IMAGE_FULL="${DOCKERHUB_USER}/${APP_IMAGE_NAME}:${APP_VERSION}"

            cp k8s/deployment.yaml k8s/deployment.rendered.yaml
            sed -i -E "s|(image:[[:space:]]*).*|\\1${IMAGE_FULL}|" k8s/deployment.rendered.yaml

            kubectl apply -f k8s/namespace.yaml
            kubectl apply -f k8s/service.yaml
            kubectl apply -f k8s/deployment.rendered.yaml
            rm -f k8s/deployment.rendered.yaml

            kubectl rollout status deployment/devops-demo-app -n "${K8S_NAMESPACE}" --timeout=120s
            kubectl get pods -n "${K8S_NAMESPACE}" -o wide
          '''
        }
      }
    }
  }

  post {
    always {
      sh '''
        rm -f k8s/deployment.rendered.yaml
        docker rmi "${APP_IMAGE_NAME}:test-${BUILD_NUMBER}" >/dev/null 2>&1 || true
        docker logout >/dev/null 2>&1 || true
      '''
    }
    success {
      echo "Deploy sukses! Akses aplikasi di http://localhost:30080 (App Version: ${env.APP_VERSION})"
    }
  }
}
