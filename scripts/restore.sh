#!/bin/sh
# Restore a backup made by backup.sh. TEST THIS on a copy (a second database and folder)
# before launch, and again every quarter: a backup that has never been restored is not a backup.
#   sh restore.sh db-2026-12-07_0200.sql.gz files-2026-12-07_0200.tar.gz
# Needs DB_NAME, DB_USER, DB_PASSWORD (of the TARGET database) and APP_DIR (target app folder).
# The target app must use the same FILE_ENCRYPTION_KEY as the site that made the backup.
set -eu
DB_FILE=${1:?give the db-....sql.gz file}
FILES=${2:-}
DB_HOST=${DB_HOST:-localhost}
APP_DIR=${APP_DIR:?set APP_DIR to the target app folder}
printf "Restore into database %s and folder %s? This overwrites them. Type yes: " "$DB_NAME" "$APP_DIR"
read -r ans
[ "$ans" = "yes" ] || { echo "Stopped."; exit 1; }
gunzip -c "$DB_FILE" | MYSQL_PWD="$DB_PASSWORD" mysql -h "$DB_HOST" -u "$DB_USER" "$DB_NAME"
echo "Database restored."
if [ -n "$FILES" ]; then
  tar -xzf "$FILES" -C "$APP_DIR"
  echo "Files restored into $APP_DIR/storage."
fi
echo "Now restart the app and open /api/health, then sign in and open a document on a test file."
