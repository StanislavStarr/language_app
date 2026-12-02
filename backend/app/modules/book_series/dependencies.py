from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.book_series.repository import SeriesRepository
from app.modules.book_series.service import SeriesService
from app.modules.books.repository import BookRepository
from app.modules.books.series_catalog import SeriesBookCatalog


def get_series_service(session: SessionDep) -> SeriesService:
    return SeriesService(
        session, SeriesRepository(session), SeriesBookCatalog(BookRepository(session))
    )


type SeriesServiceDep = Annotated[SeriesService, Depends(get_series_service)]
