from collections.abc import Mapping, Sequence
from uuid import UUID

from app.modules.irregular_verbs.schemas import IrregularVerbResponse
from app.modules.study.enums import DEFAULT_STAGES_BY_KIND, StudyStage
from app.modules.study.exercises import matching_order, pick_gap_sentence
from app.modules.study.models import StudySession
from app.modules.study.schemas import (
    GapSentenceResponse,
    StageState,
    StudyItemResponse,
    StudySessionResponse,
)
from app.modules.vocabulary.enums import SourceType
from app.modules.vocabulary.schemas import VocabularyItemResponse


def is_phrase(text: str) -> bool:
    return " " in text.strip()


def session_stages(study: StudySession) -> list[StudyStage]:
    if study.stages is None:
        return [*DEFAULT_STAGES_BY_KIND[study.kind]]
    return [StudyStage(stage) for stage in study.stages]


def study_item(
    position: int, item: VocabularyItemResponse, forms: Sequence[str]
) -> StudyItemResponse:
    phrase = is_phrase(item.lexeme.text)
    sentence = (
        None
        if phrase
        else pick_gap_sentence(
            item.source_context if item.source_type is SourceType.BOOK else None,
            item.content.example if item.content else None,
            forms,
        )
    )
    return StudyItemResponse(
        id=item.id,
        position=position,
        text=item.lexeme.text,
        is_phrase=phrase,
        ipa=item.lexeme.ipa,
        audio_url=item.lexeme.audio_url,
        translation=item.meaning.translations[0] if item.meaning.translations else "",
        definition=item.content.definition if item.content else None,
        example=item.content.example if item.content else None,
        sentence=GapSentenceResponse(text=sentence.text, answer=sentence.answer)
        if sentence
        else None,
    )


def session_response(
    study: StudySession,
    slots: Sequence[UUID | None],
    items: Sequence[VocabularyItemResponse],
    forms_by_meaning: Mapping[int, Sequence[str]],
    verbs: Sequence[IrregularVerbResponse] = (),
) -> StudySessionResponse:
    by_id = {item.id: item for item in items}
    exercises = [
        study_item(position, by_id[slot], forms_by_meaning.get(by_id[slot].meaning.id, ()))
        for position, slot in enumerate(slots)
        if slot is not None and slot in by_id
    ]
    return StudySessionResponse(
        id=study.id,
        kind=study.kind,
        status=study.status,
        collection_id=study.collection_id,
        current_stage=study.current_stage,
        stages=session_stages(study),
        stage_state=StageState.model_validate(study.stage_state),
        started_at=study.started_at,
        completed_at=study.completed_at,
        items=exercises,
        matching_order=matching_order(study.id, [exercise.id for exercise in exercises]),
        verbs=list(verbs),
    )
