from collections.abc import AsyncIterator

import pytest
from app.core.database import create_engine
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncEngine

PRIVATE_QUESTION = "a private question about the book"


@pytest.fixture
async def engine(test_database_url: str) -> AsyncIterator[AsyncEngine]:
    created: AsyncEngine = create_engine(test_database_url)
    yield created
    await created.dispose()


async def test_database_errors_do_not_carry_the_bound_values(engine: AsyncEngine) -> None:
    async with engine.connect() as connection:
        with pytest.raises(DBAPIError) as caught:
            await connection.execute(
                text("select :value from missing_table"), {"value": PRIVATE_QUESTION}
            )

    assert PRIVATE_QUESTION not in str(caught.value)
