#!/bin/sh
set -eu

if [ -z "${SOURCE_DATABASE_URL:-}" ]; then
  echo "usage: SOURCE_DATABASE_URL='postgresql://...' scripts/backup.sh" >&2
  exit 1
fi

mkdir -p backups
FILE="backups/backup-$(date +%Y%m%d-%H%M%S).dump"

docker compose -f infra/docker-compose.yml exec -T -e SOURCE="$SOURCE_DATABASE_URL" postgres \
  sh -c 'pg_dump -Fc --no-owner "$SOURCE"' > "$FILE"

echo "Saved $FILE ($(du -h "$FILE" | cut -f1))"
