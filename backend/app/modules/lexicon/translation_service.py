from app.integrations.ai.calls import call_with_one_retry
from app.integrations.ai.provider import TranslateTextRequest
from app.modules.books.selection_service import BookSelecting
from app.modules.lexicon.exceptions import AiTemporarilyUnavailableError
from app.modules.lexicon.schemas import MAX_CONTEXT_LENGTH, TranslationRequest, TranslationResponse
from app.modules.lexicon.service import LexiconProviders
from app.modules.usage.ai_choice import provider_for_plan
from app.modules.usage.enums import UsageKind
from app.modules.usage.service import UsageService
from app.modules.users.models import User


class TranslationService:
    def __init__(
        self, providers: LexiconProviders, usage: UsageService, books: BookSelecting
    ) -> None:
        self._providers = providers
        self._usage = usage
        self._books = books

    async def translate(self, user: User, request: TranslationRequest) -> TranslationResponse:
        selection = await self._books.select(user.id, request, MAX_CONTEXT_LENGTH, None)
        provider = provider_for_plan(self._providers.ai, user.plan)
        if provider is None:
            raise AiTemporarilyUnavailableError
        await self._usage.consume(user.id, user.plan, UsageKind.TEXT_TRANSLATION)
        result = await call_with_one_retry(
            "translate_text",
            lambda: provider.translate_text(
                TranslateTextRequest(selection.text, selection.sentence)
            ),
        )
        if result is None:
            raise AiTemporarilyUnavailableError
        return TranslationResponse(
            text=selection.text,
            translation=result.value.translation.strip(),
            context_sentence=selection.sentence,
        )
