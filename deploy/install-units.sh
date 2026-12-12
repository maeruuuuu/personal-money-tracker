#!/usr/bin/env bash
# Pasang unit systemd dan skrip backup di server (sekali saja, atau saat file ini berubah).
# Usage: deploy/install-units.sh [ssh-host]   default: money-tracker
set -euo pipefail

HOST="${1:-money-tracker}"
cd "$(dirname "$0")"

rsync -az --rsync-path="sudo rsync" backup.sh "$HOST:/opt/money-tracker/backup.sh"
rsync -az --rsync-path="sudo rsync" \
  money-tracker.service money-tracker-backup.service money-tracker-backup.timer \
  "$HOST:/etc/systemd/system/"

ssh "$HOST" 'sudo bash -s' <<'REMOTE'
set -euo pipefail
chown moneytracker:moneytracker /opt/money-tracker/backup.sh
chmod 755 /opt/money-tracker/backup.sh
chown root:root /etc/systemd/system/money-tracker*.service /etc/systemd/system/money-tracker*.timer
systemctl daemon-reload
systemctl enable --now money-tracker-backup.timer
systemctl list-timers money-tracker-backup.timer --no-pager
REMOTE
