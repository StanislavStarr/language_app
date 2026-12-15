from app.modules.lexicon.enums import FormPattern


def _comparable(form: str) -> str:
    return form.strip().lower()


def form_pattern(base: str, past_simple: str, past_participle: str) -> FormPattern:
    first = _comparable(base)
    second = _comparable(past_simple)
    third = _comparable(past_participle)
    if first == second == third:
        return FormPattern.ALL_SAME
    if second == third:
        return FormPattern.SAME_PAST_FORMS
    if first == third:
        return FormPattern.SAME_BASE_AND_PARTICIPLE
    return FormPattern.ALL_DIFFERENT
