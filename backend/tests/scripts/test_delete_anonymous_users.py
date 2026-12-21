from app.modules.auth.enums import AuthProvider
from app.modules.auth.models import AuthIdentity
from app.modules.users.models import User
from scripts.delete_anonymous_users import delete_anonymous_users, parse_arguments, render
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from tests.factories import create_user


async def user_count(session: AsyncSession) -> int:
    return await session.scalar(select(func.count()).select_from(User)) or 0


async def add_email_user(session: AsyncSession) -> User:
    user = await create_user(session)
    session.add(
        AuthIdentity(user_id=user.id, provider=AuthProvider.EMAIL, external_id="a@example.com")
    )
    await session.flush()
    return user


async def test_users_without_identity_are_deleted_and_registered_users_stay(
    db_session: AsyncSession,
) -> None:
    kept = await add_email_user(db_session)
    await create_user(db_session)
    await create_user(db_session)

    deleted = await delete_anonymous_users(db_session, dry_run=False)

    assert deleted == 2
    assert (await db_session.scalars(select(User.id))).all() == [kept.id]


async def test_dry_run_counts_without_deleting(db_session: AsyncSession) -> None:
    await create_user(db_session)

    counted = await delete_anonymous_users(db_session, dry_run=True)

    assert counted == 1
    assert await user_count(db_session) == 1


async def test_a_second_run_finds_nothing(db_session: AsyncSession) -> None:
    await create_user(db_session)
    await delete_anonymous_users(db_session, dry_run=False)

    assert await delete_anonymous_users(db_session, dry_run=False) == 0


def test_report_and_arguments() -> None:
    assert render(3, dry_run=True) == "would delete anonymous users: 3\n"
    assert render(3, dry_run=False) == "deleted anonymous users: 3\n"
    assert parse_arguments(["--delete"]).delete is True
    assert parse_arguments([]).delete is False
