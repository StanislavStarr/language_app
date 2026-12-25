import pytest
from app.modules.auth.enums import AuthProvider
from app.modules.auth.models import AuthIdentity
from app.modules.users.enums import UserPlan
from app.modules.users.models import User
from scripts.set_user_plan import parse_arguments, render, set_user_plan
from sqlalchemy.ext.asyncio import AsyncSession

from tests.factories import create_user


async def add_email_user(session: AsyncSession, email: str) -> AuthIdentity:
    user = await create_user(session)
    identity = AuthIdentity(user_id=user.id, provider=AuthProvider.EMAIL, external_id=email)
    session.add(identity)
    await session.flush()
    return identity


async def test_the_plan_of_the_user_with_this_address_changes(db_session: AsyncSession) -> None:
    identity = await add_email_user(db_session, "reader@example.com")
    user = await create_user(db_session)

    changed = await set_user_plan(db_session, " Reader@Example.com ", UserPlan.PREMIUM)

    assert changed is True
    await db_session.refresh(user)
    assert user.plan == UserPlan.FREE
    owner = await db_session.get_one(User, identity.user_id)
    assert owner.plan == UserPlan.PREMIUM


async def test_the_plan_can_be_taken_back(db_session: AsyncSession) -> None:
    identity = await add_email_user(db_session, "reader@example.com")
    await set_user_plan(db_session, "reader@example.com", UserPlan.PREMIUM)

    await set_user_plan(db_session, "reader@example.com", UserPlan.FREE)

    owner = await db_session.get_one(User, identity.user_id)
    assert owner.plan == UserPlan.FREE


async def test_an_unknown_address_changes_nothing(db_session: AsyncSession) -> None:
    assert await set_user_plan(db_session, "nobody@example.com", UserPlan.PREMIUM) is False


def test_the_arguments_name_the_address_and_the_plan() -> None:
    options = parse_arguments(["reader@example.com", "premium"])

    assert (options.email, options.plan) == ("reader@example.com", UserPlan.PREMIUM)


def test_an_unknown_plan_is_refused() -> None:
    with pytest.raises(SystemExit):
        parse_arguments(["reader@example.com", "gold"])


def test_the_report_names_the_outcome() -> None:
    assert render("a@example.com", UserPlan.PREMIUM, found=True) == (
        "a@example.com: plan is now premium\n"
    )
    assert render("a@example.com", UserPlan.PREMIUM, found=False) == (
        "no user with the address a@example.com\n"
    )
