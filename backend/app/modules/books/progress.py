PERCENT = 100


def progress_percent(paragraph_position: int, paragraph_count: int) -> int:
    if paragraph_count <= 0:
        return 0
    return min(PERCENT, max(0, round(paragraph_position * PERCENT / paragraph_count)))
