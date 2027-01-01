from fastapi import APIRouter, Depends, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import AuthServiceDep, ClientIp, enforce_mail_request_limit
from app.modules.auth.schemas import (
    Credentials,
    EmailRequest,
    PasswordResetConfirm,
    RefreshRequest,
    RegisteredResponse,
    TokenResponse,
    VerifyEmailRequest,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_mail_request_limit)],
    responses={409: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)
async def register(payload: Credentials, service: AuthServiceDep) -> RegisteredResponse:
    email = await service.register(payload.email, payload.password)
    return RegisteredResponse(email=email)


@router.post(
    "/login",
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
    },
)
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


@router.post("/verify-email", responses={400: {"model": ErrorResponse}})
async def verify_email(payload: VerifyEmailRequest, service: AuthServiceDep) -> TokenResponse:
    tokens = await service.verify_email(payload.email, payload.code)
    return TokenResponse.model_validate(tokens, from_attributes=True)


@router.post(
    "/resend-code",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(enforce_mail_request_limit)],
    responses={429: {"model": ErrorResponse}},
)
async def resend_code(payload: EmailRequest, service: AuthServiceDep) -> None:
    await service.resend_verification_code(payload.email)


@router.post(
    "/password-reset/request",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(enforce_mail_request_limit)],
    responses={429: {"model": ErrorResponse}},
)
async def request_password_reset(payload: EmailRequest, service: AuthServiceDep) -> None:
    await service.request_password_reset(payload.email)


@router.post(
    "/password-reset/confirm",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={400: {"model": ErrorResponse}},
)
async def confirm_password_reset(payload: PasswordResetConfirm, service: AuthServiceDep) -> None:
    await service.confirm_password_reset(payload.email, payload.code, payload.new_password)
