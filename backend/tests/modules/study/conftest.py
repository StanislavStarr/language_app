from collections.abc import Iterator, Sequence
from random import Random

import pytest
from app.modules.study.dependencies import get_study_rng
from fastapi import FastAPI


class FirstInOrderRandom(Random):
    def sample[T](self, population: Sequence[T], k: int, **_: object) -> list[T]:
        return list(population[:k])


@pytest.fixture(autouse=True)
def ordered_study_stages(app: FastAPI) -> Iterator[None]:
    app.dependency_overrides[get_study_rng] = FirstInOrderRandom
    yield
    app.dependency_overrides.pop(get_study_rng, None)
