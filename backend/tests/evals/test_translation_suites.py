import json

import httpx2
import pytest
from app.integrations.ai.provider import (
    AIUnavailableError,
    AIUsage,
    TranslateMeaningsRequest,
    TranslateTextRequest,
)
from app.integrations.ai.schemas.text_translation import TextTranslationOutput
from app.integrations.ai.schemas.translations import TranslatedMeaning, TranslationsOutput
from evals.dataset import TextTranslationCase, TranslateMeaningsCase, read_jsonl
from evals.suites import text_translation, translate_meanings
from evals.translation_judge import (
    OpenAITranslationJudge,
    TranslationJudgeInput,
    TranslationJudgeResult,
    TranslationJudgeVerdict,
    build_translation_judge_prompt,
)
from openai import AsyncOpenAI
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.integrations.ai.test_openai_provider import BASE_URL, Handler, responses_body

MEANING_CASES = read_jsonl("translate_meanings", TranslateMeaningsCase)
TEXT_CASES = read_jsonl("text_translation", TextTranslationCase)
ACCEPTABLE = {
    (case.word, meaning.id): meaning.acceptable
    for case in MEANING_CASES
    for meaning in case.meanings
}


def oracle(request: TranslateMeaningsRequest) -> TranslationsOutput:
    return TranslationsOutput(
        items=[
            TranslatedMeaning(
                meaning_id=meaning.id, translations=[ACCEPTABLE[(request.word, meaning.id)][0]]
            )
            for meaning in request.meanings
        ]
    )


def wrong(request: TranslateMeaningsRequest) -> TranslationsOutput:
    return TranslationsOutput(
        items=[
            TranslatedMeaning(meaning_id=meaning.id, translations=["неверно"])
            for meaning in request.meanings
        ]
    )


def test_the_datasets_are_not_empty_and_every_meaning_has_an_accepted_translation() -> None:
    assert len(MEANING_CASES) >= 30
    assert len(TEXT_CASES) >= 25
    assert all(meaning.acceptable for case in MEANING_CASES for meaning in case.meanings)
    assert len({case.id for case in MEANING_CASES}) == len(MEANING_CASES)
    assert len({case.id for case in TEXT_CASES}) == len(TEXT_CASES)


async def test_a_translator_that_gives_accepted_words_scores_one() -> None:
    report = await translate_meanings.run(FakeAIProvider(translations=oracle), MEANING_CASES)

    accepted, first, errors = report.metrics
    assert (accepted.value, first.value, errors.value) == (1.0, 1.0, 0.0)
    assert accepted.passed is True
    assert report.failures == []
    assert report.case_count == sum(len(case.meanings) for case in MEANING_CASES)


async def test_wrong_translations_miss_the_target_and_are_listed_per_meaning() -> None:
    report = await translate_meanings.run(FakeAIProvider(translations=wrong), MEANING_CASES)

    accepted = report.metrics[0]
    assert (accepted.value, accepted.passed) == (0.0, False)
    assert len(report.failures) == report.case_count
    assert report.failures[0].case_id == "bank/1"


async def test_a_failing_provider_counts_requests_not_crashes() -> None:
    provider = FakeAIProvider(error=AIUnavailableError("down"))

    report = await translate_meanings.run(provider, MEANING_CASES[:3])

    assert report.metrics[2].value == 1.0
    assert [failure.detail for failure in report.failures] == ["AI error: AIUnavailableError"] * 3


class ScriptedTranslationJudge:
    def __init__(self, passing: bool) -> None:
        self._passing = passing
        self.judged: list[TranslationJudgeInput] = []

    @property
    def model(self) -> str:
        return "fake-judge"

    async def judge(self, item: TranslationJudgeInput) -> TranslationJudgeResult:
        self.judged.append(item)
        verdict = TranslationJudgeVerdict(
            meaning_preserved=self._passing,
            natural_russian=True,
            passage_only=True,
            reason="fine" if self._passing else "wrong meaning",
        )
        return TranslationJudgeResult(verdict, usage=AIUsage(7, 3))


def translated(_request: TranslateTextRequest) -> TextTranslationOutput:
    return TextTranslationOutput(translation="перевод")


async def test_the_text_suite_asks_the_judge_about_every_case() -> None:
    judge = ScriptedTranslationJudge(passing=True)

    report = await text_translation.run(
        FakeAIProvider(text_translation=translated), judge, TEXT_CASES
    )

    assert report.metrics[0].value == 1.0
    assert len(judge.judged) == len(TEXT_CASES)
    assert judge.judged[0].candidate == "перевод"
    assert judge.judged[0].reference == TEXT_CASES[0].reference
    assert report.judge_model == "fake-judge"
    assert report.judge_usage.input_tokens == 7 * len(TEXT_CASES)


async def test_a_rejected_translation_is_listed_with_the_reason() -> None:
    report = await text_translation.run(
        FakeAIProvider(text_translation=translated), ScriptedTranslationJudge(False), TEXT_CASES[:2]
    )

    assert report.metrics[0].passed is False
    assert [failure.detail for failure in report.failures] == ["перевод: wrong meaning"] * 2


async def test_a_model_error_in_the_text_suite_is_not_a_crash() -> None:
    report = await text_translation.run(
        FakeAIProvider(error=AIUnavailableError("down")),
        ScriptedTranslationJudge(True),
        TEXT_CASES[:2],
    )

    assert report.metrics[1].value == 1.0


def test_the_judge_prompt_wraps_every_text_and_marks_a_missing_sentence() -> None:
    prompt = build_translation_judge_prompt(
        TranslationJudgeInput("ran out of milk", None, "закончилось молоко", "кончилось молоко")
    )

    assert "<passage>ran out of milk</passage>" in prompt
    assert "<sentence>none</sentence>" in prompt
    assert "<reference>закончилось молоко</reference>" in prompt
    assert "<candidate>кончилось молоко</candidate>" in prompt


def build_judge(handler: Handler) -> OpenAITranslationJudge:
    http_client = httpx2.AsyncClient(transport=httpx2.MockTransport(handler))
    client = AsyncOpenAI(
        api_key="test-key", base_url=BASE_URL, max_retries=0, http_client=http_client
    )
    return OpenAITranslationJudge(client, "judge-model")


@pytest.mark.parametrize(
    ("meaning", "natural", "passage_only", "passed"),
    [(True, True, True, True), (True, False, True, False), (False, True, True, False)],
)
async def test_every_check_must_hold_for_the_case_to_pass(
    meaning: bool, natural: bool, passage_only: bool, passed: bool
) -> None:
    verdict = {
        "meaning_preserved": meaning,
        "natural_russian": natural,
        "passage_only": passage_only,
        "reason": "r",
    }
    judge = build_judge(lambda _r: httpx2.Response(200, json=responses_body(verdict)))

    result = await judge.judge(TranslationJudgeInput("a", None, "ref", "cand"))

    assert result.verdict.passed is passed
    assert judge.model == "judge-model"


async def test_the_judge_asks_for_reasoning_only_when_it_is_configured() -> None:
    bodies: list[dict[str, object]] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        bodies.append(json.loads(request.content))
        verdict = {
            "meaning_preserved": True,
            "natural_russian": True,
            "passage_only": True,
            "reason": "r",
        }
        return httpx2.Response(200, json=responses_body(verdict))

    http_client = httpx2.AsyncClient(transport=httpx2.MockTransport(handler))
    client = AsyncOpenAI(
        api_key="test-key", base_url=BASE_URL, max_retries=0, http_client=http_client
    )
    item = TranslationJudgeInput("a", None, "ref", "cand")

    await OpenAITranslationJudge(client, "judge").judge(item)
    await OpenAITranslationJudge(client, "judge", "low").judge(item)

    assert "reasoning" not in bodies[0]
    assert bodies[1]["reasoning"] == {"effort": "low"}
