#!/bin/bash
set -euo pipefail

if [ -z "${TARGET_DATABASE_URL:-}" ]; then
  echo "usage: TARGET_DATABASE_URL='postgresql://...' scripts/copy-shared-data.sh" >&2
  exit 1
fi

export TARGET="$TARGET_DATABASE_URL"
COMPOSE="docker compose -f infra/docker-compose.yml"
TABLES="-t lexeme -t lexeme_form -t meaning -t translation -t irregular_verb"

echo "Copying the lexicon and irregular verbs from the local database..."
# shellcheck disable=SC2086
$COMPOSE exec -T postgres pg_dump -U vocabulary -d vocabulary --data-only --no-owner $TABLES \
  | $COMPOSE exec -T -e TARGET postgres sh -c 'psql "$TARGET" -v ON_ERROR_STOP=1 -q -o /dev/null'

echo "Done."
