from pathlib import Path

import pytest
import yaml
from app.core.config import Settings

BACKEND_DIR = Path(__file__).resolve().parents[1]
RENDER_FILE = BACKEND_DIR.parent / "infra" / "render.yaml"


@pytest.mark.parametrize(
    "given",
    [
        "postgresql://u:p@host/db?sslmode=require",
        "postgres://u:p@host/db?sslmode=require",
        "postgresql+psycopg://u:p@host/db?sslmode=require",
    ],
)
def test_a_neon_connection_string_is_made_to_use_the_psycopg_driver(
    given: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)
    settings = Settings(database_url=given, _env_file=None)

    assert settings.database_url == "postgresql+psycopg://u:p@host/db?sslmode=require"


def render_service() -> dict[str, object]:
    blueprint = yaml.safe_load(RENDER_FILE.read_text())
    [service] = blueprint["services"]
    return dict(service)


def test_the_render_service_builds_the_backend_image_and_checks_health() -> None:
    service = render_service()

    assert service["runtime"] == "docker"
    assert service["healthCheckPath"] == "/health"
    assert (BACKEND_DIR.parent / str(service["dockerfilePath"])).is_file()
    assert (BACKEND_DIR.parent / str(service["dockerContext"])).is_dir()


def test_secrets_are_not_stored_in_the_blueprint() -> None:
    service = render_service()
    env_vars = service["envVars"]
    assert isinstance(env_vars, list)
    by_key = {item["key"]: item for item in env_vars}

    assert by_key["DATABASE_URL"] == {"key": "DATABASE_URL", "sync": False}
    assert by_key["OPENAI_API_KEY"] == {"key": "OPENAI_API_KEY", "sync": False}
    assert by_key["JWT_SECRET"] == {"key": "JWT_SECRET", "generateValue": True}
    assert by_key["APP_ENV"]["value"] == "production"


def test_every_blueprint_variable_is_a_known_setting() -> None:
    service = render_service()
    env_vars = service["envVars"]
    assert isinstance(env_vars, list)
    known = {name.upper() for name in Settings.model_fields}

    assert {item["key"] for item in env_vars} <= known


def test_the_container_runs_migrations_before_the_server() -> None:
    script = (BACKEND_DIR / "start.sh").read_text().splitlines()

    migrate = script.index("alembic upgrade head")
    serve = next(i for i, line in enumerate(script) if line.startswith("exec fastapi run"))
    assert migrate < serve
    assert "${PORT:-8000}" in script[serve]


@pytest.mark.parametrize("given", ["postgresql+asyncpg://u:p@host/db", "sqlite:///local.db"])
def test_other_database_urls_are_left_untouched(given: str) -> None:
    assert Settings(database_url=given, _env_file=None).database_url == given


def test_the_image_is_built_without_dev_dependencies_and_runs_as_a_non_root_user() -> None:
    dockerfile = (BACKEND_DIR / "Dockerfile").read_text().splitlines()
    users = [line.split()[1] for line in dockerfile if line.startswith("USER ")]

    assert any("--no-dev" in line and "uv sync" in line for line in dockerfile)
    assert users and users[-1] not in {"root", "0"}
    assert "COPY tests ./tests" not in dockerfile
    assert 'CMD ["/app/start.sh"]' in dockerfile


def test_a_failing_command_stops_the_start_script() -> None:
    script = (BACKEND_DIR / "start.sh").read_text().splitlines()

    assert any(line.startswith("set -e") for line in script)
