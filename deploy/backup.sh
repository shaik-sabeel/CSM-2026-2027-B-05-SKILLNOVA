#!/usr/bin/env bash
# Daily database backup for Skill Nova.
#   ./deploy/backup.sh                 (from the project folder)
# Cron (every night at 02:30):
#   30 2 * * * cd /opt/skillnova && ./deploy/backup.sh >> backups/backup.log 2>&1
#
# Keeps BACKUP_KEEP_DAYS days (default 14) in BACKUP_DIR (default ./backups).
# IMPORTANT: also keep a copy of DATA_ENCRYPTION_KEY somewhere safe (not next to the backups):
# without it, journals and chats in a backup cannot be read.
set -euo pipefail
umask 077

COMPOSE=${COMPOSE:-"docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml"}
DB_NAME=${POSTGRES_DB:-skillnova}
DB_USER=${POSTGRES_USER:-skillnova}
DIR=${BACKUP_DIR:-./backups}
KEEP=${BACKUP_KEEP_DAYS:-14}

mkdir -p "$DIR"
STAMP=$(date +%Y-%m-%d_%H%M%S)
FILE="$DIR/skillnova_$STAMP.dump"

# Custom format: compressed, and restore can pick single tables.
$COMPOSE exec -T db pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "$FILE.part"

# Check the file can be read back before trusting it.
if ! $COMPOSE exec -T db pg_restore --list < "$FILE.part" > /dev/null; then
  echo "$(date -Is) backup FAILED: dump could not be read" >&2
  rm -f "$FILE.part"; exit 1
fi
mv "$FILE.part" "$FILE"
echo "$(date -Is) backup OK: $FILE ($(du -h "$FILE" | cut -f1))"

# Remove old backups.
find "$DIR" -name 'skillnova_*.dump' -type f -mtime +"$KEEP" -print -delete | sed 's/^/removed old backup: /'
