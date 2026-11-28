# Lab Praktek DevOps End-to-End (Antigravity + WSL2 + Docker + Jenkins + kind)

Lab ini dirancang untuk mempraktikkan alur kerja DevOps secara penuh dan **100% gratis** tanpa Docker Desktop:

```text
[Antigravity IDE] -> [GitHub] -> [Jenkins (Docker)] -> [Docker Hub] -> [Kubernetes kind (3 Node)] -> [Browser User]
```

## Struktur Proyek

- `app/` — Aplikasi web Node.js (`/`, `/api/info`, `/healthz`), unit test (`node --test`), dan multi-stage `Dockerfile`.
- `k8s/` — Konfigurasi multi-node cluster `kind` (`1 control-plane + 2 worker`) dan manifest Kubernetes (`Namespace`, `Deployment`, `NodePort Service`).
- `jenkins/` — Image Jenkins custom (dibekali `docker-cli` + `kubectl`), `docker-compose.yml`, dan script helper `start-jenkins.sh`.
- `Jenkinsfile` — Pipeline CI/CD otomatis: *Checkout -> Unit Test -> Build & Push Docker Hub -> Deploy ke kind*.

---

## Persiapan Awal di WSL 2 (Ubuntu)

Masuk ke folder proyek dari terminal Ubuntu WSL 2:

```bash
cd /mnt/c/Users/AhmadSyafiqMaulanaZu/Documents/Devops
```

Pastikan `git`, `kubectl`, dan `kind` sudah terpasang di Ubuntu WSL 2:

```bash
# 1. Install git & curl jika belum ada
sudo apt-get update && sudo apt-get install -y git curl

# 2. Install kind (untuk arsitektur amd64 / x86_64)
curl -Lo ./kind https://kind.sigs.k8s.io/dl/v0.27.0/kind-linux-amd64
chmod +x ./kind
sudo mv ./kind /usr/local/bin/kind

# 3. Install kubectl
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
chmod +x kubectl
sudo mv kubectl /usr/local/bin/kubectl

# Verifikasi
git --version
kind version
kubectl version --client
```

---

## Tahap 1: Simulasi Developer (Test & Build Docker Manual)

Sebelum memakai Kubernetes dan Jenkins, pahami cara menguji dan membungkus aplikasi dengan Docker:

```bash
# 1. Jalankan unit test di dalam stage 'test' Dockerfile
docker build --target test -t devops-demo-app:test ./app

# 2. Build image production
docker build --target production -t devops-demo-app:1.0.0 ./app

# 3. Jalankan container manual
docker run --rm -d --name demo-local -p 3000:3000 devops-demo-app:1.0.0
```

Buka browser di Windows dan akses `http://localhost:3000`. Jika sudah tampil, matikan container test tadi:

```bash
docker stop demo-local
```

---

## Tahap 2: Bangun Cluster Kubernetes Sendiri (`kind`) & Deploy Manual

Kita akan membangun cluster Kubernetes multi-node (1 Control Plane + 2 Worker) di atas Docker, dengan port `30080` terpetakan ke `localhost:30080`.

```bash
# 1. Bangun cluster Kubernetes
kind create cluster --config k8s/kind-config.yaml

# 2. Cek semua node cluster (tunggu hingga status Ready)
kubectl get nodes

# 3. Load image lokal Tahap 1 ke node kind (khusus tes manual sebelum pakai Docker Hub)
kind load docker-image devops-demo-app:1.0.0 --name devops-cluster

# 4. Deploy manifest Kubernetes
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml

# 5. Cek Pod tersebar di worker nodes
kubectl get pods -n devops-app -o wide
```

Buka browser di Windows: **`http://localhost:30080`**.

### Eksperimen Belajar Kubernetes:
- **Cek Load Balancing antar Pod:** Klik tombol *Muat Ulang Status Pod* beberapa kali — perhatikan `Pod / Container Hostname` berganti-ganti di antara 2 Pod.
- **Cek Self-Healing:** Hapus 1 Pod dengan `kubectl delete pod -n devops-app <nama-pod>`, lalu pantau `kubectl get pods -n devops-app -w` — Kubernetes langsung membuat Pod pengganti.
- **Cek Scaling:** Jalankan `kubectl scale deployment/devops-demo-app -n devops-app --replicas=3`.

---

## Tahap 3: Siapkan GitHub & Docker Hub (Gratis)

1. Buat repository baru di **GitHub** (misalnya `devops-cicd-lab`).
2. Hubungkan folder ini ke GitHub dan push:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial DevOps lab setup"
   git remote add origin https://github.com/<USERNAME_GITHUB>/devops-cicd-lab.git
   git push -u origin main
   ```
3. Buat akun **Docker Hub** (gratis), lalu buat **Access Token** di *Account Settings -> Personal access tokens* (permission: *Read & Write*).

---

## Tahap 4: Jalankan Jenkins di Docker & Buat Pipeline CI/CD

### 4.1 Jalankan Jenkins

Pastikan cluster `kind` dari Tahap 2 sudah berjalan (karena Jenkins akan bergabung ke Docker network `kind`), lalu jalankan:

```bash
chmod +x jenkins/start-jenkins.sh
./jenkins/start-jenkins.sh
```

Ambil password awal admin Jenkins:

```bash
docker exec jenkins-devops cat /var/jenkins_home/secrets/initialAdminPassword
```

Buka **`http://localhost:8080`** di browser Windows:
1. Masukkan password di atas.
2. Pilih **Install suggested plugins**.
3. Buat user admin pertama Anda.

### 4.2 Siapkan Kubeconfig Khusus untuk Jenkins

Karena Jenkins berjalan di dalam container Docker (bukan langsung di host WSL), Jenkins mengakses API server Kubernetes melalui hostname container `devops-cluster-control-plane:6443` pada network `kind`:

```bash
kind get kubeconfig --name devops-cluster --internal > kubeconfig-jenkins.yaml
```

*(File `kubeconfig-jenkins.yaml` sudah masuk `.gitignore` agar tidak ter-push ke GitHub.)*

### 4.3 Tambahkan 2 Credentials di Jenkins

Di Dashboard Jenkins, masuk ke **Manage Jenkins -> Credentials -> System -> Global credentials -> Add Credentials**:

1. **Docker Hub (`dockerhub-creds`)**
   - Kind: `Username with password`
   - Username: `<username Docker Hub Anda>`
   - Password: `<Access Token Docker Hub Anda>`
   - ID: **`dockerhub-creds`**
2. **Kubeconfig Kubernetes (`kubeconfig-kind`)**
   - Kind: `Secret file`
   - File: upload `kubeconfig-jenkins.yaml`
   - ID: **`kubeconfig-kind`**

### 4.4 Buat Pipeline Job

1. Klik **New Item** -> isi nama `devops-demo-pipeline` -> pilih **Pipeline** -> **OK**.
2. Di bagian **Pipeline**:
   - Definition: **Pipeline script from SCM**
   - SCM: **Git**
   - Repository URL: URL repo GitHub Anda
   - Branch Specifier: `*/main`
   - Script Path: `Jenkinsfile`
3. Klik **Save**, lalu klik **Build Now** untuk build pertama (build pertama juga mendaftarkan jadwal `pollSCM` otomatis tiap 1 menit).

---

## Tahap 5: Praktek End-to-End (Coding hingga Diakses User)

Sekarang rasakan alur lengkapnya:
1. Buka [app/src/server.js](app/src/server.js) di **Antigravity IDE**.
2. Ubah nilai fallback `APP_MESSAGE` (baris 10), misalnya menjadi `'Versi 2 - Auto Deploy via Jenkins & Kubernetes!'`.
3. Simpan file, lalu commit & push dari terminal:
   ```bash
   git add app/src/server.js
   git commit -m "feat: update welcome message"
   git push
   ```
4. Tunggu maksimal ~1 menit (atau klik *Build Now*):
   - Jenkins menarik kode terbaru dari GitHub
   - Menjalankan unit test (`docker build --target test`)
   - Membangun image baru dan mengunggahnya ke Docker Hub (`1.0.2`)
   - Menjalankan `kubectl apply` dan `kubectl rollout status` ke cluster `kind`
5. Refresh browser di **`http://localhost:30080`** — pesan baru dan `App Version` (`1.0.2`) langsung muncul tanpa downtime!

---

## Perintah Pembersihan (Jika Selesai Latihan)

```bash
# Matikan Jenkins (data tersimpan di Docker volume jenkins_home)
docker compose -f jenkins/docker-compose.yml down

# Hapus cluster kind (untuk menghemat RAM saat tidak dipakai)
kind delete cluster --name devops-cluster
```
