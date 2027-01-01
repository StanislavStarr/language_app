from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.clock import Clock, get_clock
from app.core.config import get_settings
from app.core.database import SessionDep
from app.core.rate_limit import (
    MultiWindowRateLimiter,
    SlidingWindowRateLimiter,
    get_rate_limiter,
)
from app.modules.auth.attempt_repository import AuthAttemptRepository
from app.modules.auth.constants import UNKNOWN_CLIENT_IP
from app.modules.auth.exceptions import TokenMissingError
from app.modules.auth.login_attempts import LoginAttemptGuard
from app.modules.auth.repository import AuthIdentityRepository
from app.modules.auth.service import AuthCollaborators, AuthService
from app.modules.auth.session_repository import AuthSessionRepository
from app.modules.auth.session_service import SessionService
from app.modules.email_codes.dependencies import EmailCodeSchedulerDep, EmailCodeServiceDep
from app.modules.users.dependencies import UserServiceDep
from app.modules.users.models import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_service(
    session: SessionDep,
    user_service: UserServiceDep,
    codes: EmailCodeServiceDep,
    code_scheduler: EmailCodeSchedulerDep,
    clock: Annotated[Clock, Depends(get_clock)],
) -> AuthService:
    settings = get_settings()
    collaborators = AuthCollaborators(
        users=user_service,
        sessions=SessionService(AuthSessionRepository(session), settings, clock),
        attempts=LoginAttemptGuard(
            AuthAttemptRepository(session), clock, settings.jwt_secret.get_secret_value()
        ),
        codes=codes,
        code_scheduler=code_scheduler,
        clock=clock,
    )
    return AuthService(session, AuthIdentityRepository(session), collaborators)


type AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


def get_client_ip(request: Request) -> str:
    return request.client.host if request.client else UNKNOWN_CLIENT_IP


type ClientIp = Annotated[str, Depends(get_client_ip)]


def enforce_mail_request_limit(request: Request, client_ip: ClientIp) -> None:
    limiter: MultiWindowRateLimiter = request.app.state.mail_rate_limiter
    limiter.acquire(client_ip)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    service: AuthServiceDep,
) -> User:
    if credentials is None:
        raise TokenMissingError
    return await service.authenticate(credentials.credentials)


type CurrentUser = Annotated[User, Depends(get_current_user)]


async def get_rate_limited_user(
    user: CurrentUser,
    limiter: Annotated[SlidingWindowRateLimiter, Depends(get_rate_limiter)],
) -> User:
    limiter.acquire(user.id)
    return user


type RateLimitedUser = Annotated[User, Depends(get_rate_limited_user)]
