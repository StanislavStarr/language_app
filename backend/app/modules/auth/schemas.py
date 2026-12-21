from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.modules.auth.constants import (
    EMAIL_MAX_LENGTH,
    PASSWORD_INPUT_LIMIT,
    REFRESH_TOKEN_MAX_LENGTH,
)


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr = Field(max_length=EMAIL_MAX_LENGTH)
    password: str = Field(min_length=1, max_length=PASSWORD_INPUT_LIMIT)


class RefreshRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refresh_token: str = Field(min_length=1, max_length=REFRESH_TOKEN_MAX_LENGTH)


class RegisteredResponse(BaseModel):
    email: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
