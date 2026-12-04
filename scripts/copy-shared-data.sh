#!/bin/sh
set -eu

if [ -z "${TARGET_DATABASE_URL:-}" ]; then
  echo "usage: TARGET_DATABASE_URL='postgresql://...' scripts/copy-shared-data.sh" >&2
  exit 1
fi

COMPOSE="docker compose -f infra/docker-compose.yml"
TABLES="-t lexeme -t lexeme_form -t meaning -t translation -t irregular_verb"

echo "Copying the lexicon and irregular verbs from the local database..."
# shellcheck disable=SC2086
$COMPOSE exec -T postgres pg_dump -U vocabulary -d vocabulary --data-only --no-owner $TABLES \
  | $COMPOSE exec -T -e TARGET="$TARGET_DATABASE_URL" postgres sh -c 'psql "$TARGET" -v ON_ERROR_STOP=1 -q'

echo "Aligning the id sequences..."
$COMPOSE exec -T -e TARGET="$TARGET_DATABASE_URL" postgres sh -c 'psql "$TARGET" -v ON_ERROR_STOP=1 -q' <<'SQL'
DO $$
DECLARE
  copied text;
BEGIN
  FOREACH copied IN ARRAY ARRAY['lexeme', 'lexeme_form', 'meaning', 'translation', 'irregular_verb']
  LOOP
    EXECUTE format(
      'SELECT setval(pg_get_serial_sequence(%L, ''id''), coalesce(max(id), 1), max(id) IS NOT NULL) FROM %I',
      copied, copied
    );
  END LOOP;
END
$$;
SQL

echo "Done."
