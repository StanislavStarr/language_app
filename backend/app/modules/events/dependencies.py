from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.events.recorder import EventRecorder


def get_event_recorder(session: SessionDep) -> EventRecorder:
    return EventRecorder(session)


type EventRecorderDep = Annotated[EventRecorder, Depends(get_event_recorder)]
