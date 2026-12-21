from fastapi import APIRouter, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import AuthServiceDep, ClientIp
from app.modules.auth.schemas import (
    Credentials,
    RefreshRequest,
    RegisteredResponse,
    TokenResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorResponse}},
)
async def register(payload: Credentials, service: AuthServiceDep) -> RegisteredResponse:
    email = await service.register(payload.email, payload.password)
    return RegisteredResponse(email=email)


@router.post("/login", responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}})
async def login(
    payload: Credentials, service: AuthServiceDep, client_ip: ClientIp
) -> TokenResponse:
    tokens = await service.login(payload.email, payload.password, client_ip)
    return TokenResponse.model_validate(tokens, from_attributes=True)


@router.post("/refresh", responses={401: {"model": ErrorResponse}})
async def refresh(payload: RefreshRequest, service: AuthServiceDep) -> TokenResponse:
    tokens = await service.refresh(payload.refresh_token)
    return TokenResponse.model_validate(tokens, from_attributes=True)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(payload: RefreshRequest, service: AuthServiceDep) -> None:
    await service.logout(payload.refresh_token)
