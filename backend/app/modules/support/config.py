from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class SupportConfig:
    group_id: int
    owner_id: int
    webhook_secret: str
