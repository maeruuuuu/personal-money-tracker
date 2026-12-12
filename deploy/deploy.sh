#!/usr/bin/env bash
# Build di laptop, kirim ke server sebagai release baru, migrate, lalu pindahkan symlink `current`.
# Kalau health check gagal, symlink dikembalikan ke release sebelumnya.
# Usage: deploy/deploy.sh [ssh-host]   default: money-tracker
# Env:   SKIP_TESTS=1 untuk melewati `pnpm test`
set -euo pipefail

HOST="${1:-money-tracker}"
APP_DIR=/opt/money-tracker
KEEP_RELEASES=3
RELEASE="$(date +%Y%m%d-%H%M%S)"
REMOTE_RELEASE="$APP_DIR/releases/$RELEASE"

cd "$(dirname "$0")/.."

if [ -z "${SKIP_TESTS:-}" ]; then
  pnpm test
fi
pnpm build

echo "==> Mengirim release $RELEASE ke $HOST"
ssh "$HOST" "sudo -u moneytracker mkdir -p '$REMOTE_RELEASE'"
RSYNC_AS_APP=(--rsync-path="sudo -u moneytracker rsync")
rsync -az "${RSYNC_AS_APP[@]}" --exclude node_modules .output/ "$HOST:$REMOTE_RELEASE/"
rsync -az "${RSYNC_AS_APP[@]}" drizzle/ "$HOST:$REMOTE_RELEASE/drizzle/"
rsync -az "${RSYNC_AS_APP[@]}" scripts/migrate.mjs "$HOST:$REMOTE_RELEASE/server/migrate.mjs"

ssh "$HOST" 'sudo bash -s' -- "$RELEASE" "$KEEP_RELEASES" <<'REMOTE'
set -euo pipefail
RELEASE="$1"
KEEP_RELEASES="$2"
APP_DIR=/opt/money-tracker
RELEASE_DIR="$APP_DIR/releases/$RELEASE"
DB_URL=file:/var/lib/money-tracker/db.sqlite
as_app() { sudo -u moneytracker "$@" </dev/null; }

echo "==> Memasang dependency produksi"
cd "$RELEASE_DIR/server"
as_app npm install --omit=dev --no-audit --no-fund --loglevel=error

echo "==> Backup sebelum migration"
as_app "$APP_DIR/backup.sh" pre-deploy

echo "==> Migration"
cd "$RELEASE_DIR"
as_app env NUXT_DATABASE_URL="$DB_URL" node server/migrate.mjs

PREVIOUS="$(readlink -f "$APP_DIR/current" 2>/dev/null || true)"

echo "==> Mengaktifkan release"
as_app ln -sfn "$RELEASE_DIR" "$APP_DIR/current.new"
as_app mv -T "$APP_DIR/current.new" "$APP_DIR/current"
systemctl enable money-tracker >/dev/null 2>&1
systemctl restart money-tracker

echo "==> Health check"
healthy=0
for _ in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:3000/api/auth/me >/dev/null 2>&1; then healthy=1; break; fi
  sleep 1
done

if [ "$healthy" -ne 1 ]; then
  echo "Health check gagal" >&2
  journalctl -u money-tracker -n 20 --no-pager >&2 || true
  if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
    echo "==> Rollback ke $PREVIOUS" >&2
    as_app ln -sfn "$PREVIOUS" "$APP_DIR/current.new"
    as_app mv -T "$APP_DIR/current.new" "$APP_DIR/current"
    systemctl restart money-tracker
  else
    systemctl stop money-tracker
  fi
  exit 1
fi

echo "==> Membersihkan release lama (simpan $KEEP_RELEASES)"
current="$(readlink -f "$APP_DIR/current")"
ls -1dt "$APP_DIR"/releases/*/ | sed 's#/$##' | tail -n +"$((KEEP_RELEASES + 1))" | while read -r old; do
  [ "$old" != "$current" ] && rm -rf "$old"
done

echo "Deploy $RELEASE berhasil"
REMOTE
