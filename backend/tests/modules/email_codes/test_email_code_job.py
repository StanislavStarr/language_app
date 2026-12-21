from app.core.config import get_settings
from app.core.job_runtime import installed_runtime
from app.integrations.email.provider import PermanentEmailError, TransientEmailError
from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.repository import EmailCodeRepository
from app.modules.email_codes.scheduler import EmailCodeScheduler
from app.modules.email_codes.service import EmailCodeService
from procrastinate import App
from procrastinate.testing import InMemoryConnector
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.fakes.clock import FakeClock
from tests.fakes.email import FakeEmailSender
from tests.fakes.job_runtime import runtime_over

EMAIL = "reader@example.com"


async def scheduled_code(session: AsyncSession, clock: FakeClock) -> str:
    user = await create_user(session)
    service = EmailCodeService(
        EmailCodeRepository(session), clock, get_settings().jwt_secret.get_secret_value()
    )
    code_id = await service.issue(user.id, EMAIL, EmailCodePurpose.VERIFY_EMAIL)
    assert code_id is not None
    await EmailCodeScheduler().schedule(code_id)
    return str(code_id)


def only_job(in_memory_jobs: App) -> dict[str, object]:
    connector = in_memory_jobs.connector
    assert isinstance(connector, InMemoryConnector)
    [job] = connector.jobs.values()
    return dict(job)


async def test_the_job_receives_only_the_code_id(
    db_session: AsyncSession, clock: FakeClock, in_memory_jobs: App
) -> None:
    code_id = await scheduled_code(db_session, clock)

    job = only_job(in_memory_jobs)

    assert job["task_name"] == "send_email_code"
    assert job["args"] == {"code_id": code_id}
    assert job["queue_name"] == "email"


async def test_a_transient_failure_is_retried(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender, in_memory_jobs: App
) -> None:
    await scheduled_code(db_session, clock)
    outbox.failures.append(TransientEmailError())

    with installed_runtime(runtime_over(db_session, email=outbox)):
        await in_memory_jobs.run_worker_async(wait=False)

    job = only_job(in_memory_jobs)
    assert (job["status"], job["attempts"]) == ("todo", 1)


async def test_a_permanent_failure_is_not_retried(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender, in_memory_jobs: App
) -> None:
    await scheduled_code(db_session, clock)
    outbox.failures.append(PermanentEmailError())

    with installed_runtime(runtime_over(db_session, email=outbox)):
        await in_memory_jobs.run_worker_async(wait=False)

    job = only_job(in_memory_jobs)
    assert (job["status"], job["attempts"]) == ("failed", 1)
