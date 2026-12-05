#!/bin/bash
set -euo pipefail

if [ -z "${SOURCE_DATABASE_URL:-}" ]; then
  echo "usage: SOURCE_DATABASE_URL='postgresql://...' scripts/backup.sh" >&2
  exit 1
fi

export SOURCE="$SOURCE_DATABASE_URL"
mkdir -p backups
FILE="backups/backup-$(date +%Y%m%d-%H%M%S).dump"

if ! docker compose -f infra/docker-compose.yml exec -T -e SOURCE postgres \
  sh -c 'pg_dump -Fc --no-owner "$SOURCE"' > "$FILE"; then
  rm -f "$FILE"
  echo "Backup failed" >&2
  exit 1
fi

echo "Saved $FILE ($(du -h "$FILE" | cut -f1))"
