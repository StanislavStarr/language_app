import argparse
import asyncio
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

from app.core.config import get_settings
from app.core.database import Base, create_engine, create_session_factory
from app.core.models import load_all_models
from app.modules.auth.models import AuthAttempt, AuthSession
from app.modules.email_codes.models import EmailCode
from app.modules.events.models import ProductEvent
from app.modules.usage.models import DailyUsage
from sqlalchemy import ColumnElement, delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

EXPIRED_SESSION_GRACE = timedelta(days=30)
EMAIL_CODE_RETENTION = timedelta(days=7)
LOGIN_ATTEMPT_RETENTION = timedelta(days=1)
PRODUCT_EVENT_RETENTION = timedelta(days=180)
DAILY_USAGE_RETENTION = timedelta(days=35)


@dataclass(frozen=True, slots=True)
class PurgeRule:
    name: str
    table: type[Base]
    stale: ColumnElement[bool]


def purge_rules(now: datetime) -> list[PurgeRule]:
    today: date = now.date()
    return [
        PurgeRule(
            "auth_session",
            AuthSession,
            AuthSession.expires_at < now - EXPIRED_SESSION_GRACE,
        ),
        PurgeRule("email_code", EmailCode, EmailCode.created_at < now - EMAIL_CODE_RETENTION),
        PurgeRule(
            "auth_attempt",
            AuthAttempt,
            AuthAttempt.attempted_at < now - LOGIN_ATTEMPT_RETENTION,
        ),
        PurgeRule(
            "product_event",
            ProductEvent,
            ProductEvent.created_at < now - PRODUCT_EVENT_RETENTION,
        ),
        PurgeRule("daily_usage", DailyUsage, DailyUsage.day < today - DAILY_USAGE_RETENTION),
    ]


def parse_arguments(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Delete data older than its retention period")
    parser.add_argument("--delete", action="store_true")
    return parser.parse_args(arguments)


async def purge_expired_data(
    session: AsyncSession, now: datetime, *, dry_run: bool
) -> dict[str, int]:
    counts: dict[str, int] = {}
    for rule in purge_rules(now):
        statement = select(func.count()).select_from(rule.table).where(rule.stale)
        counts[rule.name] = await session.scalar(statement) or 0
        if not dry_run:
            await session.execute(delete(rule.table).where(rule.stale))
    if not dry_run:
        await session.commit()
    return counts


def render(counts: dict[str, int], *, dry_run: bool) -> str:
    verb = "would delete" if dry_run else "deleted"
    return "".join(f"{verb} {name}: {count}\n" for name, count in counts.items())


async def run(*, dry_run: bool) -> dict[str, int]:
    load_all_models()
    engine = create_engine(get_settings().database_url)
    try:
        async with create_session_factory(engine)() as session:
            return await purge_expired_data(session, datetime.now(UTC), dry_run=dry_run)
    finally:
        await engine.dispose()


def main() -> None:
    options = parse_arguments()
    counts = asyncio.run(run(dry_run=not options.delete))
    sys.stdout.write(render(counts, dry_run=not options.delete))


if __name__ == "__main__":
    main()
