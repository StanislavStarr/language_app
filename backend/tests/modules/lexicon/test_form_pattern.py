import json
from pathlib import Path

import pytest
from app.modules.lexicon.enums import FormPattern
from app.modules.lexicon.form_pattern import form_pattern


@pytest.mark.parametrize(
    ("base", "past_simple", "past_participle", "expected"),
    [
        ("put", "put", "put", FormPattern.ALL_SAME),
        ("bend", "bent", "bent", FormPattern.SAME_PAST_FORMS),
        ("come", "came", "come", FormPattern.SAME_BASE_AND_PARTICIPLE),
        ("go", "went", "gone", FormPattern.ALL_DIFFERENT),
    ],
)
def test_the_pattern_tells_which_forms_coincide(
    base: str, past_simple: str, past_participle: str, expected: FormPattern
) -> None:
    assert form_pattern(base, past_simple, past_participle) == expected


def test_case_and_surrounding_spaces_do_not_matter() -> None:
    assert form_pattern("Put", " put ", "PUT") == FormPattern.ALL_SAME


def test_variants_are_compared_as_a_whole() -> None:
    assert form_pattern("burn", "burnt / burned", "burnt / burned") == FormPattern.SAME_PAST_FORMS
    assert form_pattern("get", "got", "got / gotten") == FormPattern.ALL_DIFFERENT
    assert form_pattern("be", "was / were", "been") == FormPattern.ALL_DIFFERENT


def test_the_bundled_verbs_all_get_a_pattern() -> None:
    verbs = json.loads(Path("scripts/data/irregular_verbs.json").read_text(encoding="utf-8"))
    patterns = {
        form_pattern(verb["base"], verb["past_simple"], verb["past_participle"]) for verb in verbs
    }

    assert patterns == set(FormPattern)
