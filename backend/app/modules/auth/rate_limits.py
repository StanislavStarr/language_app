import time
from collections.abc import Callable

from app.core.rate_limit import MultiWindowRateLimiter, SlidingWindowRateLimiter
from app.modules.auth.constants import MAIL_REQUEST_WINDOWS


def build_mail_rate_limiter(
    clock: Callable[[], float] = time.monotonic,
) -> MultiWindowRateLimiter:
    return MultiWindowRateLimiter(
        [SlidingWindowRateLimiter(limit, window, clock) for limit, window in MAIL_REQUEST_WINDOWS]
    )
