import pytest
from scripts.check_module_coverage import FileReport, Report, Summary, module_percent


def report(**files: tuple[int, int]) -> Report:
    return Report(
        files={
            f"app/modules/{module}/service.py": FileReport(
                summary=Summary(
                    **{
                        "covered_lines": covered,
                        "num_statements": total,
                    }
                )
            )
            for module, (covered, total) in files.items()
        }
    )


def test_the_percent_is_the_share_of_covered_lines_of_the_module() -> None:
    assert module_percent(report(study=(80, 100), books=(1, 100)), "study") == 80.0


def test_files_of_the_same_module_are_added_up() -> None:
    both = Report(
        files={
            "app/modules/study/a.py": FileReport(
                summary=Summary(covered_lines=10, num_statements=20)
            ),
            "app/modules/study/b.py": FileReport(
                summary=Summary(covered_lines=30, num_statements=30)
            ),
        }
    )

    assert module_percent(both, "study") == 80.0


def test_a_module_without_data_is_an_error_not_zero_percent() -> None:
    with pytest.raises(LookupError):
        module_percent(report(books=(1, 2)), "study")
