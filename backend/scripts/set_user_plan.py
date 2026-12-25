import argparse
import asyncio
import sys
from collections.abc import Sequence

from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.modules.auth.enums import AuthProvider
from app.modules.auth.models import AuthIdentity
from app.modules.users.enums import UserPlan
from app.modules.users.models import User
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession


def parse_arguments(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Set the plan of the user with this address")
    parser.add_argument("email")
    parser.add_argument("plan", type=UserPlan, choices=list(UserPlan))
    return parser.parse_args(arguments)


async def set_user_plan(session: AsyncSession, email: str, plan: UserPlan) -> bool:
    user = await session.scalar(
        select(User)
        .join(AuthIdentity, AuthIdentity.user_id == User.id)
        .where(
            AuthIdentity.provider == AuthProvider.EMAIL,
            AuthIdentity.external_id == email.strip().lower(),
        )
    )
    if user is None:
        return False
    user.plan = plan
    await session.commit()
    return True


def render(email: str, plan: UserPlan, *, found: bool) -> str:
    if not found:
        return f"no user with the address {email}\n"
    return f"{email}: plan is now {plan.value}\n"


async def run(email: str, plan: UserPlan) -> bool:
    load_all_models()
    engine = create_engine(get_settings().database_url)
    try:
        async with create_session_factory(engine)() as session:
            return await set_user_plan(session, email, plan)
    finally:
        await engine.dispose()


def main() -> None:
    options = parse_arguments()
    found = asyncio.run(run(options.email, options.plan))
    sys.stdout.write(render(options.email, options.plan, found=found))
    if not found:
        sys.exit(1)


if __name__ == "__main__":
    main()
