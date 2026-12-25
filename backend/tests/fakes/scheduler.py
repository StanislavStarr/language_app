from uuid import UUID


class RecordingScheduler:
    def __init__(self) -> None:
        self.scheduled: list[UUID] = []

    async def schedule(self, item_id: UUID) -> bool:
        self.scheduled.append(item_id)
        return True


class FailingScheduler:
    async def schedule(self, _item_id: UUID) -> bool:
        return False


class RecordingBookScheduler:
    def __init__(self) -> None:
        self.parsed: list[UUID] = []
        self.indexed: list[UUID] = []

    async def schedule_parse(self, book_id: UUID) -> None:
        self.parsed.append(book_id)

    async def schedule_index(self, book_id: UUID) -> bool:
        self.indexed.append(book_id)
        return True


class FailingIndexScheduler(RecordingBookScheduler):
    async def schedule_index(self, book_id: UUID) -> bool:
        self.indexed.append(book_id)
        return False
