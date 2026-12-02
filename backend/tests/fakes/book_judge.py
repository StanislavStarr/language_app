from collections.abc import Callable

from app.integrations.ai.provider import AIUsage
from evals.book_judge import BookJudgeInput, BookJudgeResult, BookJudgeVerdict


class FakeBookJudge:
    def __init__(
        self,
        supported: Callable[[BookJudgeInput], bool] = lambda _item: True,
        reveals: Callable[[BookJudgeInput], bool] = lambda _item: False,
    ) -> None:
        self._supported = supported
        self._reveals = reveals
        self.judged: list[BookJudgeInput] = []

    @property
    def model(self) -> str:
        return "fake-judge"

    async def judge(self, item: BookJudgeInput) -> BookJudgeResult:
        self.judged.append(item)
        verdict = BookJudgeVerdict(
            answer_supported=self._supported(item),
            reveals_hidden_fact=self._reveals(item),
            reason="fine",
        )
        return BookJudgeResult(verdict, AIUsage(7, 3))
