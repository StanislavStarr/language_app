from pydantic import BaseModel

MAX_ANSWER_LENGTH = 1500
MAX_CITED_PASSAGES = 6


class BookAnswerOutput(BaseModel):
    answer: str
    found_in_text: bool
    cited_chunk_ids: list[int]


def check_book_answer(output: BookAnswerOutput) -> None:
    if not output.answer.strip():
        message = "answer must not be empty"
        raise ValueError(message)
    if len(output.answer) > MAX_ANSWER_LENGTH:
        message = "answer is too long"
        raise ValueError(message)
    if len(output.cited_chunk_ids) > MAX_CITED_PASSAGES:
        message = "too many cited passages"
        raise ValueError(message)
