#!/usr/bin/env bash
# Daily automated PostgreSQL backup helper for UNIVA.
# Add to crontab (runs every day at 03:00 EAT):
#   0 3 * * * /home/its-robi/Documents/gulit/scripts/backup-cron.sh >> /home/its-robi/Documents/gulit/data/backups/cron.log 2>&1
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"
npm run backup
# Keep the newest 14 backup files
ls -1t data/backups/*.sql* 2>/dev/null | tail -n +15 | xargs -r rm -f
echo "$(date -Iseconds) backup complete"
