# ticket-pulse-devsecops-demo

Proyek demonstrasi perkuliahan **DevSecOps** berbasis **Node.js (ESM)** untuk aplikasi **Ticket Pulse** (Sistem Reservasi Tiket Event). Proyek ini dirancang agar dosen dapat mendemonstrasikan secara langsung di depan kelas bagaimana 4 lapisan pengamanan otomatis bekerja di **GitHub Actions** sebelum kode atau container image lolos ke tahap rilis.

---

## Arsitektur 4 Lapisan DevSecOps

Pipeline pada [`.github/workflows/devsecops.yml`](file:///Users/humaprathama/development/teaching-material/devops-12-devsecops/.github/workflows/devsecops.yml) membagi pemeriksaan keamanan ke dalam 3 job yang mencakup 4 lapisan:

```
  git push (branch: main)
         │
         ├──► [Job 1: secret-and-iac-audit]
         │       ├── Lapisan 1: Gitleaks (fetch-depth: 0) -> scan seluruh riwayat komit
         │       └── Lapisan 3: Trivy Config (`trivy config .`) -> Dockerfile & Terraform
         │
         ├──► [Job 2: dependency-audit]
         │       └── Lapisan 2: `npm --prefix backend audit --omit=dev --audit-level=high`
         │
         ▼ (needs: [secret-and-iac-audit, dependency-audit])
      [Job 3: container-security-gate]
         └── Lapisan 4: `docker build` + Trivy Image Gate (`CRITICAL,HIGH`, `exit-code: 1`)
                        + unggah laporan SARIF (`if: always()`)
```

| Lapisan | Job GitHub Actions | Tool / Perintah | Tujuan Demonstrasi |
| :--- | :--- | :--- | :--- |
| **1. Secret Scanning** | `secret-and-iac-audit` | `gitleaks/gitleaks-action@v2` (`fetch-depth: 0`) | Membuktikan rahasia yang sudah dihapus di `HEAD` tetap terdeteksi pada riwayat Git (Commit #2). |
| **2. Dependency Audit** | `dependency-audit` | `npm --prefix backend audit --omit=dev --audit-level=high` | Memastikan dependensi produksi (`express`, `pg`) bebas CVE tingkat `HIGH` / `CRITICAL`. |
| **3. Misconfiguration Scan** | `secret-and-iac-audit` | `aquasecurity/trivy-action@0.28.0` (`scan-type: 'config'`) | Mendeteksi container berjalan sebagai `root` (`AVD-DS-0002`) dan firewall membuka port `5432` ke `0.0.0.0/0` (`AVD-DIG-0001`). |
| **4. Container Image Gate** | `container-security-gate` | `aquasecurity/trivy-action@0.28.0` (`exit-code: '1'`, SARIF) | Memblokir image Docker lokal dengan CVE `CRITICAL`/`HIGH` dan menyimpan laporan SARIF. |

---

## Struktur Proyek

```text
.
├── .github/
│   └── workflows/
│       └── devsecops.yml           # Pipeline 4 lapisan DevSecOps (3 jobs)
├── .gitignore                      # Mengabaikan node_modules/, .env, *.sarif
├── README.md
├── backend/
│   ├── Dockerfile                  # Versi awal tanpa USER node (sengaja rentan untuk demo)
│   ├── package.json                # Node.js ESM + express ^4.19.2 + pg ^8.11.5
│   └── src/
│       ├── config/
│       │   └── db.js               # Pool PostgreSQL dari process.env.DATABASE_URL
│       └── server.js               # REST API: GET /healthz & GET /api/tickets
├── infra/
│   └── terraform/
│       └── security.tf             # Firewall DigitalOcean membuka port 5432 ke 0.0.0.0/0 (sengaja rentan)
└── scripts/
    └── setup-demo-history.sh       # Pembentuk 4 komit otomatis untuk demo riwayat Git
```

---

## Menjalankan Aplikasi Secara Lokal

### 1. Instalasi Dependensi & Audit Lokal
```bash
npm --prefix backend install
npm --prefix backend audit --omit=dev --audit-level=high
```

### 2. Menjalankan Server API
Tanpa `DATABASE_URL`, service tetap dapat berjalan dalam mode **demo fallback** (katalog tiket in-memory) sehingga mudah diuji di kelas tanpa harus menyalakan database PostgreSQL terlebih dahulu:
```bash
npm --prefix backend start
```

Untuk menguji dengan PostgreSQL nyata, berikan `DATABASE_URL` melalui environment variable (tanpa menyimpan password di kode sumber):
```bash
DATABASE_URL="postgres://appuser:password_anda@localhost:5432/tickets" npm --prefix backend start
```

### 3. Menguji Endpoint
```bash
curl -s http://localhost:3000/healthz
curl -s http://localhost:3000/api/tickets
```

Contoh respons `GET /healthz`:
```json
{
  "status": "ok",
  "service": "ticket-pulse-api",
  "version": "1.0.0",
  "database": {
    "configured": false,
    "status": "fallback-in-memory"
  },
  "timestamp": "2026-12-16T00:00:00.000Z"
}
```

---

## Persiapan Demo Multi-Komit Sebelum Perkuliahan

Jalankan skrip berikut untuk menginisialisasi repositori Git lokal dengan 4 komit berurutan:
```bash
chmod +x scripts/setup-demo-history.sh
./scripts/setup-demo-history.sh
```
*(Gunakan `./scripts/setup-demo-history.sh --force` jika ingin menghapus `.git` lama dan mengulang skenario dari awal.)*

Skrip akan membentuk 4 komit berikut pada branch `main`:
1. **`feat: initialize ticket-pulse event service`** — Menambahkan kerangka awal proyek, `package-lock.json`, dan `backend/src/server.js`.
2. **`chore: add temporary database connection config`** — Secara sengaja menyisipkan file `backend/.env.backup` berisi kredensial PostgreSQL dan AWS sintetis.
3. **`chore: remove temporary env backup file`** — Menghapus `backend/.env.backup` dengan `git rm` (simulasi developer mengira rahasia sudah aman karena file tidak lagi ada di `HEAD`).
4. **`ci(security): add devsecops security gate workflow`** — Menambahkan `db.js`, `Dockerfile`, `security.tf`, dan `.github/workflows/devsecops.yml`.

> **Penting untuk Dosen:** Jangan menjalankan `git add scripts/setup-demo-history.sh` ke repositori demo yang di-push ke GitHub, karena skrip tersebut berisi string kredensial sintetis pembangkit `backend/.env.backup`. Biarkan skrip tersebut tidak terlacak (*untracked*) secara lokal agar Gitleaks hanya menyoroti file yang sudah dihapus pada Commit #2.

---

## Panduan Demonstrasi di Depan Kelas

### Tahap 1: Push Kondisi Awal (Pipeline Sengaja Gagal)
1. Buat repositori kosong baru di GitHub (disarankan di akun personal agar `gitleaks/gitleaks-action@v2` berjalan tanpa kebutuhan `GITLEAKS_LICENSE` organisasi).
2. Push branch `main`:
   ```bash
   git remote add origin <URL_REPO_GITHUB_ANDA>
   git push -u origin main
   ```
3. Buka tab **Actions** pada GitHub dan tunjukkan temuan berikut:
   - **Lapisan 1 (Gitleaks):** Gagal dan melaporkan kebocoran kredensial pada Commit #2 (`backend/.env.backup`), meskipun file tersebut sudah tidak ada di Commit #4 (`HEAD`).
   - **Lapisan 3 (Trivy Config):** Tetap berjalan (`if: ${{ !cancelled() }}`) dan melaporkan:
     - `backend/Dockerfile`: `AVD-DS-0002` (**HIGH**) — container berjalan sebagai user `root` karena tidak ada instruksi `USER`.
     - `infra/terraform/security.tf`: `AVD-DIG-0001` (**CRITICAL**) — aturan firewall `inbound_rule` membuka port `5432` ke `0.0.0.0/0`.
   - **Lapisan 2 (`npm audit`):** Lulus jika tidak ada CVE `HIGH`/`CRITICAL` pada `express` & `pg` produksi.
   - **Lapisan 4 (`container-security-gate`):** Tidak dijalankan karena `needs: [secret-and-iac-audit, dependency-audit]` memblokir build/gate saat lapisan hulu gagal.

### Tahap 2: Remediasi Langsung di Kelas (Menuju Pipeline Hijau)
1. **Perbaiki `backend/Dockerfile`** — Tambahkan `USER node` sebelum `EXPOSE 3000`:
   ```dockerfile
   COPY --chown=node:node src ./src
   USER node
   EXPOSE 3000
   CMD ["node", "src/server.js"]
   ```
2. **Perbaiki `infra/terraform/security.tf`** — Batasi akses PostgreSQL port `5432` hanya ke subnet internal aplikasi (bukan `0.0.0.0/0`):
   ```hcl
   inbound_rule {
     protocol         = "tcp"
     port_range       = "5432"
     source_addresses = ["10.10.2.0/24"]
   }
   ```
3. **Bersihkan Riwayat Secret & Rotasi Kredensial** — Tunjukkan kepada mahasiswa bahwa `git rm` tidak cukup; rahasia harus dirotasi dan riwayat Git dibersihkan (misalnya dengan `git filter-repo` atau membuat ulang riwayat bersih untuk demo), atau diuji ulang dengan `workflow_dispatch` setelah riwayat bersih.
4. Setelah Commit #2 bersih dan misconfiguration diperbaiki, `secret-and-iac-audit` dan `dependency-audit` akan **lulus**, sehingga `container-security-gate` berjalan, memindai image `ticket-pulse-api:ci-scan`, dan mengunggah laporan `trivy-results.sarif` ke tab **Security** / **Artifacts**.
