#!/usr/bin/env bash
# Restore Skill Nova's database from a backup made by backup.sh.
#   ./deploy/restore.sh backups/skillnova_2026-12-12_023000.dump
# This REPLACES the current data. The API is stopped while it runs.
set -euo pipefail

COMPOSE=${COMPOSE:-"docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml"}
DB_NAME=${POSTGRES_DB:-skillnova}
DB_USER=${POSTGRES_USER:-skillnova}
FILE=${1:?Usage: ./deploy/restore.sh <backup file>}
[ -f "$FILE" ] || { echo "No such file: $FILE" >&2; exit 1; }

if [ "${RESTORE_YES:-}" != "1" ]; then
  read -r -p "This replaces ALL current data in '$DB_NAME' with $FILE. Type RESTORE to continue: " ok
  [ "$ok" = "RESTORE" ] || { echo "Cancelled."; exit 1; }
fi

$COMPOSE stop api
trap '$COMPOSE start api' EXIT
$COMPOSE exec -T db pg_restore -U "$DB_USER" -d "$DB_NAME" --clean --if-exists --no-owner --single-transaction < "$FILE"
echo "Restore finished from $FILE. Starting the API again."
