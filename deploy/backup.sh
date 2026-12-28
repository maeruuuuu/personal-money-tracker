#!/usr/bin/env bash
# Backup konsisten database SQLite (sqlite3 .backup aman walau aplikasi sedang menulis).
# Usage: backup.sh [label]   label default: daily
set -euo pipefail

# Jalankan dari / supaya find tidak gagal kalau dipanggil dari folder yang tidak bisa dibaca user ini
cd /

DB_PATH="${DB_PATH:-/var/lib/money-tracker/db.sqlite}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/money-tracker}"
KEEP_DAYS="${KEEP_DAYS:-14}"
LABEL="${1:-daily}"

if [ ! -f "$DB_PATH" ]; then
  echo "Database tidak ditemukan di $DB_PATH, backup dilewati"
  exit 0
fi

mkdir -p "$BACKUP_DIR"
dest="$BACKUP_DIR/db-$LABEL-$(date +%Y%m%d-%H%M%S).sqlite"

sqlite3 "$DB_PATH" ".backup '$dest'"

if [ "$(sqlite3 "$dest" 'PRAGMA integrity_check;')" != "ok" ]; then
  echo "Integrity check gagal untuk $dest" >&2
  rm -f "$dest"
  exit 1
fi

gzip -9 "$dest"
find "$BACKUP_DIR" -name 'db-*.sqlite.gz' -mtime +"$KEEP_DAYS" -delete

echo "Backup selesai: $dest.gz"
