#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -S /var/run/docker.sock ]; then
  echo "Error: /var/run/docker.sock tidak ditemukan. Pastikan Docker service berjalan di WSL."
  exit 1
fi

if ! docker network inspect kind >/dev/null 2>&1; then
  echo "Error: Docker network 'kind' belum ada."
  echo "Bangun cluster kind terlebih dahulu (Tahap 2) dengan perintah:"
  echo "  kind create cluster --config k8s/kind-config.yaml"
  exit 1
fi

export DOCKER_GID
DOCKER_GID="$(stat -c '%g' /var/run/docker.sock)"

echo "Menjalankan Jenkins dengan DOCKER_GID=${DOCKER_GID} pada network 'kind'..."
docker compose -f "${SCRIPT_DIR}/docker-compose.yml" up -d --build
