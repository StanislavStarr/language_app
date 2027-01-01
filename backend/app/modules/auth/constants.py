from datetime import timedelta

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128
PASSWORD_INPUT_LIMIT = 1024
EMAIL_MAX_LENGTH = 254
REFRESH_TOKEN_MAX_LENGTH = 128
REFRESH_REPLAY_GRACE = timedelta(seconds=30)
LOGIN_ATTEMPT_LIMIT = 5
LOGIN_ATTEMPT_WINDOW = timedelta(minutes=15)
UNKNOWN_CLIENT_IP = "unknown"
MAIL_REQUEST_WINDOWS = (
    (3, timedelta(minutes=1)),
    (5, timedelta(minutes=5)),
    (20, timedelta(hours=1)),
)
