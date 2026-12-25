from dataclasses import dataclass

from app.integrations.ai.provider import AIProvider


@dataclass(frozen=True, slots=True)
class AIProviders:
    basic: AIProvider | None
    advanced: AIProvider | None
