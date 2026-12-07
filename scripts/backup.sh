#!/bin/sh
# Daily backup of the Clear Now Now portal: database dump + uploaded files.
# Add as a daily cron job in the hosting panel, e.g.
#   /bin/sh /home/USER/clear-now-now/scripts/backup.sh >> /home/USER/backups/backup.log 2>&1
# Settings (set them at the top of the cron command or in ~/.cnn-backup.env):
#   DB_NAME, DB_USER, DB_PASSWORD, DB_HOST (default localhost)
#   APP_DIR     app folder (default: the folder above this script)
#   BACKUP_DIR  where backups go (default: $HOME/backups/clear-now-now) - keep it OUTSIDE public_html
#   KEEP_DAYS   how many daily backups to keep (default 14)
# Copy backups off the server regularly (e.g. download weekly, or rclone to cloud storage).
# Uploaded files are already encrypted; the FILE_ENCRYPTION_KEY is NOT in the backup: keep it in your password manager.
set -eu
[ -f "$HOME/.cnn-backup.env" ] && . "$HOME/.cnn-backup.env"
APP_DIR=${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}
BACKUP_DIR=${BACKUP_DIR:-$HOME/backups/clear-now-now}
KEEP_DAYS=${KEEP_DAYS:-14}
DB_HOST=${DB_HOST:-localhost}
STAMP=$(date +%Y-%m-%d_%H%M)
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077

if [ -n "${DB_NAME:-}" ]; then
  MYSQL_PWD="$DB_PASSWORD" mysqldump --single-transaction --routines --no-tablespaces -h "$DB_HOST" -u "$DB_USER" "$DB_NAME" | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"
  echo "$(date -u +%FT%TZ) database -> db-$STAMP.sql.gz ($(du -h "$BACKUP_DIR/db-$STAMP.sql.gz" | cut -f1))"
fi
STORAGE=${STORAGE_DIR:-$APP_DIR/storage}
if [ -d "$STORAGE" ]; then
  tar -czf "$BACKUP_DIR/files-$STAMP.tar.gz" -C "$(dirname "$STORAGE")" --exclude='.keys' "$(basename "$STORAGE")"
  echo "$(date -u +%FT%TZ) files -> files-$STAMP.tar.gz ($(du -h "$BACKUP_DIR/files-$STAMP.tar.gz" | cut -f1))"
fi
find "$BACKUP_DIR" -name 'db-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -name 'files-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
