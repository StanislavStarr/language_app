import argparse
import asyncio
import sys
from collections.abc import Sequence

from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.modules.auth.models import AuthIdentity
from app.modules.users.models import User
from sqlalchemy import ColumnElement, delete, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession


def parse_arguments(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Delete users without any sign-in identity together with their data"
    )
    parser.add_argument("--delete", action="store_true")
    return parser.parse_args(arguments)


def has_no_identity() -> ColumnElement[bool]:
    return ~exists().where(AuthIdentity.user_id == User.id)


async def delete_anonymous_users(session: AsyncSession, *, dry_run: bool) -> int:
    if dry_run:
        counted = await session.scalar(
            select(func.count()).select_from(User).where(has_no_identity())
        )
        return counted or 0
    deleted = await session.scalars(delete(User).where(has_no_identity()).returning(User.id))
    count = len(deleted.all())
    await session.commit()
    return count


def render(count: int, *, dry_run: bool) -> str:
    verb = "would delete" if dry_run else "deleted"
    return f"{verb} anonymous users: {count}\n"


async def run(*, dry_run: bool) -> int:
    load_all_models()
    engine = create_engine(get_settings().database_url)
    try:
        async with create_session_factory(engine)() as session:
            return await delete_anonymous_users(session, dry_run=dry_run)
    finally:
        await engine.dispose()


def main() -> None:
    options = parse_arguments()
    count = asyncio.run(run(dry_run=not options.delete))
    sys.stdout.write(render(count, dry_run=not options.delete))


if __name__ == "__main__":
    main()
