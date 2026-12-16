#!/usr/bin/env bash
set -euo pipefail

# Skrip ini menginisialisasi repositori Git lokal dengan 4 komit berurutan
# untuk mendemonstrasikan deteksi riwayat rahasia lama Gitleaks dan temuan
# misconfiguration Trivy di depan kelas.
#
# Catatan: `scripts/setup-demo-history.sh` sengaja TIDAK di-commit ke repositori
# demo agar Gitleaks hanya melaporkan kebocoran pada `backend/.env.backup` di Commit #2.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
FORCE_REINIT=false

if [[ "${1:-}" == "--force" ]]; then
  FORCE_REINIT=true
elif [[ -n "${1:-}" ]]; then
  echo "Penggunaan: $0 [--force]" >&2
  exit 1
fi

cd "${REPO_ROOT}"

if [[ -d ".git" ]]; then
  if [[ "${FORCE_REINIT}" != "true" ]]; then
    echo "Error: Direktori .git sudah ada di ${REPO_ROOT}." >&2
    echo "Jalankan ulang dengan '--force' untuk menghapus .git dan membangun ulang 4 komit demo:" >&2
    echo "  ./scripts/setup-demo-history.sh --force" >&2
    exit 1
  fi
  echo "[setup] Menghapus direktori .git lama (--force)..."
  rm -rf .git
fi

# Pastikan file backup sementara tidak tertinggal dari proses sebelumnya
rm -f backend/.env.backup

echo "[setup] Menginisialisasi repositori Git pada branch 'main'..."
git init -b main

# Set identitas git lokal hanya jika belum dikonfigurasi secara global/lokal
if ! git config user.name >/dev/null 2>&1; then
  git config user.name "DevSecOps Lecturer"
fi
if ! git config user.email >/dev/null 2>&1; then
  git config user.email "lecturer@ticketpulse.local"
fi

echo "[commit 1/4] Menghasilkan backend/package-lock.json dan melakukan commit awal..."
npm --prefix backend install --package-lock-only
git add README.md .gitignore backend/package.json backend/package-lock.json backend/src/server.js
git commit -m "feat: initialize ticket-pulse event service"

echo "[commit 2/4] Membuat kebocoran rahasia sementara pada backend/.env.backup..."
cat <<'EOF' > backend/.env.backup
DATABASE_URL="postgres://admin:S3cr3tPr0dP@ssw0rd99@db.ticketpulse.internal:5432/tickets"
AWS_ACCESS_KEY_ID="AKIA3X7K5M2P4Q6R5T2V"
AWS_SECRET_ACCESS_KEY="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"
EOF
git add -f backend/.env.backup
git commit -m "chore: add temporary database connection config"

echo "[commit 3/4] Menghapus backend/.env.backup (penghapusan palsu di HEAD)..."
git rm backend/.env.backup
git commit -m "chore: remove temporary env backup file"

echo "[commit 4/4] Menambahkan db.js, Dockerfile, Terraform, dan pipeline GitHub Actions..."
git add backend/src/config/db.js backend/Dockerfile infra/terraform/security.tf .github/workflows/devsecops.yml
git commit -m "ci(security): add devsecops security gate workflow"

echo ""
echo "=== Riwayat 4 Komit Demo Berhasil Dibentuk ==="
git log --oneline --stat
echo ""
echo "Langkah berikutnya untuk demonstrasi di GitHub Actions:"
echo "  1. Buat repositori baru (kosong) di GitHub."
echo "  2. Hubungkan remote dan push branch main:"
echo "       git remote add origin <URL_REPO_GITHUB_ANDA>"
echo "       git push -u origin main"
echo "  3. Jika push ulang ke repo yang sudah ada, jalankan workflow secara manual"
echo "     via tab Actions -> Run workflow (workflow_dispatch) agar Gitleaks memindai"
echo "     seluruh riwayat komit dari Commit #1 sampai HEAD."