from collections.abc import Iterator

import psycopg
import pytest
from alembic import command
from app.core.config import get_settings
from app.modules.lexicon.form_pattern import form_pattern
from sqlalchemy.engine import make_url

from tests.conftest import build_alembic_config

SCRATCH_DATABASE_NAME = "vocabulary_migration_roundtrip"


@pytest.fixture
def scratch_database_url() -> Iterator[str]:
    base_url = make_url(get_settings().database_url)
    admin_dsn = base_url.set(drivername="postgresql").render_as_string(hide_password=False)
    with psycopg.connect(admin_dsn, autocommit=True) as admin:
        admin.execute(f"DROP DATABASE IF EXISTS {SCRATCH_DATABASE_NAME}")
        admin.execute(f"CREATE DATABASE {SCRATCH_DATABASE_NAME}")
        yield base_url.set(database=SCRATCH_DATABASE_NAME).render_as_string(hide_password=False)
        admin.execute(f"DROP DATABASE {SCRATCH_DATABASE_NAME}")


def fetch_all(database_url: str, query: str) -> list[tuple[object, ...]]:
    dsn = make_url(database_url).set(drivername="postgresql").render_as_string(hide_password=False)
    with psycopg.connect(dsn) as connection:
        return connection.execute(query).fetchall()


def test_upgrade_seeds_languages_and_downgrade_removes_schema(scratch_database_url: str) -> None:
    config = build_alembic_config(scratch_database_url)

    command.upgrade(config, "head")
    jobs_table = fetch_all(scratch_database_url, "SELECT to_regclass('procrastinate_jobs')")
    user_tables = fetch_all(
        scratch_database_url, "SELECT to_regclass('\"user\"'), to_regclass('auth_identity')"
    )
    usage_table = fetch_all(scratch_database_url, "SELECT to_regclass('daily_usage')")
    lexicon_tables = fetch_all(
        scratch_database_url,
        "SELECT count(*) FROM pg_tables WHERE tablename IN "
        "('lexeme', 'lexeme_form', 'meaning', 'translation', 'meaning_content', "
        "'sense_selection', 'irregular_verb')",
    )
    trigram_index = fetch_all(
        scratch_database_url,
        "SELECT indexdef FROM pg_indexes WHERE indexname = 'ix_lexeme_normalized_text_trgm'",
    )
    chunk_indexes = fetch_all(
        scratch_database_url,
        "SELECT indexdef FROM pg_indexes WHERE tablename = 'book_chunk' ORDER BY indexname",
    )
    seeded = fetch_all(scratch_database_url, "SELECT code FROM language ORDER BY id")
    extensions = fetch_all(scratch_database_url, "SELECT extname FROM pg_extension")
    command.downgrade(config, "base")
    table_after_downgrade = fetch_all(scratch_database_url, "SELECT to_regclass('language')")
    extensions_after_downgrade = fetch_all(scratch_database_url, "SELECT extname FROM pg_extension")
    jobs_table_after_downgrade = fetch_all(
        scratch_database_url, "SELECT to_regclass('procrastinate_jobs')"
    )
    user_tables_after_downgrade = fetch_all(
        scratch_database_url, "SELECT to_regclass('\"user\"'), to_regclass('auth_identity')"
    )
    usage_table_after_downgrade = fetch_all(
        scratch_database_url, "SELECT to_regclass('daily_usage')"
    )
    lexicon_tables_after_downgrade = fetch_all(
        scratch_database_url,
        "SELECT count(*) FROM pg_tables WHERE tablename IN ('lexeme', 'meaning', 'translation')",
    )
    command.upgrade(config, "head")

    assert lexicon_tables == [(7,)]
    assert lexicon_tables_after_downgrade == [(0,)]
    assert len(trigram_index) == 1
    assert "gin_trgm_ops" in str(trigram_index[0][0])
    chunk_index_definitions = " ".join(str(row[0]) for row in chunk_indexes)
    assert "USING hnsw (embedding vector_cosine_ops)" in chunk_index_definitions
    assert "USING gin (search_vector)" in chunk_index_definitions
    assert "(book_id, end_position)" in chunk_index_definitions
    assert usage_table == [("daily_usage",)]
    assert usage_table_after_downgrade == [(None,)]
    assert user_tables == [('"user"', "auth_identity")]
    assert user_tables_after_downgrade == [(None, None)]
    assert jobs_table == [("procrastinate_jobs",)]
    assert jobs_table_after_downgrade == [(None,)]
    assert seeded == [("en",), ("ru",)]
    assert {("vector",), ("pg_trgm",), ("fuzzystrmatch",)} <= set(extensions)
    assert table_after_downgrade == [(None,)]
    assert {("vector",), ("pg_trgm",), ("fuzzystrmatch",)}.isdisjoint(extensions_after_downgrade)


def execute(database_url: str, statement: str, *params: str) -> None:
    dsn = make_url(database_url).set(drivername="postgresql").render_as_string(hide_password=False)
    with psycopg.connect(dsn) as connection:
        connection.execute(statement, params)


def test_form_pattern_migration_fills_the_verbs_that_already_exist(
    scratch_database_url: str,
) -> None:
    config = build_alembic_config(scratch_database_url)
    command.upgrade(config, "0018")
    verbs = (
        ("go", "went", "gone"),
        ("bend", "bent", "bent"),
        ("come", "came", "come"),
        ("Put", "put ", "PUT"),
        ("burn", "burnt / burned", "burnt / burned"),
    )
    for base, past_simple, past_participle in verbs:
        execute(
            scratch_database_url,
            "INSERT INTO lexeme (language_id, text, normalized_text, type, source) "
            "SELECT id, %s, lower(%s), 'word', 'wiktionary' FROM language WHERE code = 'en'",
            base,
            base,
        )
        execute(
            scratch_database_url,
            "INSERT INTO irregular_verb "
            "(base_lexeme_id, past_simple, past_participle, translation) "
            "SELECT id, %s, %s, 'x' FROM lexeme WHERE text = %s",
            past_simple,
            past_participle,
            base,
        )

    command.upgrade(config, "0019")
    filled = fetch_all(
        scratch_database_url,
        "SELECT lexeme.text, irregular_verb.form_pattern FROM irregular_verb "
        "JOIN lexeme ON lexeme.id = irregular_verb.base_lexeme_id ORDER BY irregular_verb.id",
    )
    command.downgrade(config, "0018")
    columns_after_downgrade = fetch_all(
        scratch_database_url,
        "SELECT count(*) FROM information_schema.columns "
        "WHERE table_name = 'irregular_verb' AND column_name = 'form_pattern'",
    )
    command.upgrade(config, "0019")
    filled_again = fetch_all(
        scratch_database_url,
        "SELECT lexeme.text, irregular_verb.form_pattern FROM irregular_verb "
        "JOIN lexeme ON lexeme.id = irregular_verb.base_lexeme_id ORDER BY irregular_verb.id",
    )

    expected = [
        (base, form_pattern(base, past_simple, past_participle).value)
        for base, past_simple, past_participle in verbs
    ]
    assert filled == expected
    assert columns_after_downgrade == [(0,)]
    assert filled_again == expected


def test_phrasal_verb_migration_creates_and_drops_the_table(scratch_database_url: str) -> None:
    config = build_alembic_config(scratch_database_url)
    query = "SELECT to_regclass('phrasal_verb')"
    command.upgrade(config, "0019")
    before = fetch_all(scratch_database_url, query)

    command.upgrade(config, "0020")
    created = fetch_all(scratch_database_url, query)
    command.downgrade(config, "0019")
    dropped = fetch_all(scratch_database_url, query)
    command.upgrade(config, "0020")
    recreated = fetch_all(scratch_database_url, query)

    assert before == dropped == [(None,)]
    assert created == recreated == [("phrasal_verb",)]


def test_email_auth_migration_removes_device_identities_and_adds_session_tables(
    scratch_database_url: str,
) -> None:
    config = build_alembic_config(scratch_database_url)
    command.upgrade(config, "0020")
    execute(
        scratch_database_url,
        'INSERT INTO "user" (id, native_language_id, learning_language_id, cefr_level, '
        "answer_language) SELECT gen_random_uuid(), ru.id, en.id, 'A1', 'en_simple' "
        "FROM language ru, language en WHERE ru.code = 'ru' AND en.code = 'en'",
    )
    execute(
        scratch_database_url,
        "INSERT INTO auth_identity (user_id, provider, external_id, secret_hash) "
        "SELECT id, 'device', 'install-1', 'hash' FROM \"user\"",
    )

    command.upgrade(config, "0021")
    execute(
        scratch_database_url,
        "INSERT INTO auth_identity (user_id, provider, external_id, secret_hash) "
        "SELECT id, 'email', 'reader@example.com', 'hash' FROM \"user\"",
    )
    identities = fetch_all(scratch_database_url, "SELECT count(*) FROM auth_identity")
    users = fetch_all(scratch_database_url, 'SELECT count(*) FROM "user"')
    tables = fetch_all(
        scratch_database_url, "SELECT to_regclass('auth_session'), to_regclass('auth_attempt')"
    )
    verified_at = fetch_all(
        scratch_database_url,
        "SELECT count(*) FROM information_schema.columns "
        "WHERE table_name = 'auth_identity' AND column_name = 'verified_at'",
    )
    command.downgrade(config, "0020")
    tables_after_downgrade = fetch_all(
        scratch_database_url, "SELECT to_regclass('auth_session'), to_regclass('auth_attempt')"
    )
    identities_after_downgrade = fetch_all(
        scratch_database_url, "SELECT count(*) FROM auth_identity"
    )
    command.upgrade(config, "0021")

    assert identities == [(1,)]
    assert identities_after_downgrade == [(0,)]
    assert users == [(1,)]
    assert tables == [("auth_session", "auth_attempt")]
    assert verified_at == [(1,)]
    assert tables_after_downgrade == [(None, None)]


def test_email_code_migration_creates_and_drops_the_table(scratch_database_url: str) -> None:
    config = build_alembic_config(scratch_database_url)
    query = "SELECT to_regclass('email_code')"
    command.upgrade(config, "0021")
    before = fetch_all(scratch_database_url, query)

    command.upgrade(config, "0022")
    created = fetch_all(scratch_database_url, query)
    command.downgrade(config, "0021")
    dropped = fetch_all(scratch_database_url, query)
    command.upgrade(config, "0022")
    recreated = fetch_all(scratch_database_url, query)

    assert before == dropped == [(None,)]
    assert created == recreated == [("email_code",)]


def test_user_plan_migration_defaults_to_free_and_accepts_the_new_usage_kinds(
    scratch_database_url: str,
) -> None:
    config = build_alembic_config(scratch_database_url)
    command.upgrade(config, "0022")
    execute(
        scratch_database_url,
        'INSERT INTO "user" (id, native_language_id, learning_language_id, cefr_level, '
        "answer_language) SELECT gen_random_uuid(), ru.id, en.id, 'A1', 'ru' "
        "FROM language ru, language en WHERE ru.code = 'ru' AND en.code = 'en'",
    )

    command.upgrade(config, "0023")
    plans = fetch_all(scratch_database_url, 'SELECT plan FROM "user"')
    execute(
        scratch_database_url,
        "INSERT INTO daily_usage (user_id, day, kind, count) "
        "SELECT id, current_date, 'text_translation', 1 FROM \"user\"",
    )
    command.downgrade(config, "0022")
    plan_columns = fetch_all(
        scratch_database_url,
        "SELECT count(*) FROM information_schema.columns "
        "WHERE table_name = 'user' AND column_name = 'plan'",
    )
    usage_after_downgrade = fetch_all(scratch_database_url, "SELECT count(*) FROM daily_usage")
    command.upgrade(config, "0023")

    assert plans == [("free",)]
    assert plan_columns == [(0,)]
    assert usage_after_downgrade == [(0,)]
