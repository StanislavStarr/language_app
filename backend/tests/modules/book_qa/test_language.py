import pytest
from app.modules.book_qa.language import (
    AnswerLanguageChoice,
    question_language,
    resolve_answer_language,
)
from app.modules.users.enums import AnswerLanguage


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("Кто такой Белый Кролик?", AnswerLanguage.RU),
        ("Who is the White Rabbit?", AnswerLanguage.EN_SIMPLE),
        ("Who is Белый Кролик?", AnswerLanguage.RU),
        ("Что значит rabbit hole в этой книге?", AnswerLanguage.RU),
        ("1865?!", None),
        ("   ", None),
        ("Да no", None),
    ],
)
def test_the_language_is_the_script_that_has_more_letters(
    question: str, expected: AnswerLanguage | None
) -> None:
    assert question_language(question) == expected


def test_an_explicit_choice_always_wins() -> None:
    russian = "Кто это?"
    english = "Who is it?"

    assert (
        resolve_answer_language(russian, AnswerLanguageChoice.EN_SIMPLE, AnswerLanguage.RU)
        == AnswerLanguage.EN_SIMPLE
    )
    assert (
        resolve_answer_language(english, AnswerLanguageChoice.RU, AnswerLanguage.EN_SIMPLE)
        == AnswerLanguage.RU
    )


def test_auto_follows_the_question_and_falls_back_to_the_profile() -> None:
    auto = AnswerLanguageChoice.AUTO

    assert resolve_answer_language("Кто это?", auto, AnswerLanguage.EN_SIMPLE) == AnswerLanguage.RU
    assert resolve_answer_language("Who?", auto, AnswerLanguage.RU) == AnswerLanguage.EN_SIMPLE
    assert resolve_answer_language("1865?", auto, AnswerLanguage.RU) == AnswerLanguage.RU
    assert (
        resolve_answer_language("1865?", auto, AnswerLanguage.EN_SIMPLE) == AnswerLanguage.EN_SIMPLE
    )
