from datetime import timedelta

CODE_DIGITS = 6
CODE_PATTERN = rf"^[0-9]{{{CODE_DIGITS}}}$"
CODE_TTL = timedelta(minutes=15)
CODE_MAX_ATTEMPTS = 5
CODE_RESEND_INTERVAL = timedelta(seconds=60)
CODES_PER_HOUR = 5
CODE_FAILURES_PER_HOUR = 10
CODE_HOUR = timedelta(hours=1)
EMAIL_CODE_MAX_SEND_ATTEMPTS = 3
