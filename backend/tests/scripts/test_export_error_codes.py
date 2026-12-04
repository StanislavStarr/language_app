import json

from scripts.export_error_codes import ERROR_CODES_FILE, collect_error_codes


def test_every_application_error_code_is_collected() -> None:
    codes = collect_error_codes()

    assert {"usage_limit_exceeded", "book_not_indexed", "ai_temporarily_unavailable"} <= set(codes)
    assert "app_error" not in codes
    assert codes == sorted(set(codes))


def test_the_committed_list_for_the_client_is_up_to_date() -> None:
    committed = json.loads(ERROR_CODES_FILE.read_text())

    assert committed == collect_error_codes(), "run `make api-types`"
