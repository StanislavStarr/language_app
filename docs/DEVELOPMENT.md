# Разработка: команды и окружение

Основные команды запускаются из корня репозитория через `make`. Список целей — `Makefile`.

## Первый запуск

1. Docker Desktop запущен.
2. `cp backend/.env.example backend/.env` и заполнить значения (`OPENAI_API_KEY` и др. — вручную).
3. `make up` — Postgres с pgvector.
4. `make migrate` — схема БД (после T1.2).
5. `make backend-dev` — API на http://localhost:8000 (сервер слушает `0.0.0.0`, чтобы телефон достучался
   по LAN-IP; только для доверенных сетей, не запускайте в публичном Wi-Fi), документация на `/docs`.
6. `make mobile-dev` — Expo; QR-код открыть в Expo Go (телефон в той же Wi-Fi).

## Docker и база данных

| Команда | Что делает |
| --- | --- |
| `make up` | Поднимает Postgres и ждёт, пока он станет healthy |
| `make down` | Останавливает контейнеры, данные сохраняются |
| `make db-reset` | Удаляет volume и создаёт чистую БД (данные пропадут) |
| `docker compose -f infra/docker-compose.yml ps` | Статус контейнеров |
| `docker compose -f infra/docker-compose.yml logs -f postgres` | Логи Postgres |
| `docker compose -f infra/docker-compose.yml exec postgres psql -U vocabulary -d vocabulary` | Консоль psql |
| `docker compose -f infra/docker-compose.yml exec postgres psql -U vocabulary -d vocabulary_test` | Тестовая БД |

- Базы: `vocabulary` (разработка) и `vocabulary_test` (тесты). Пользователь и пароль: `vocabulary`.
- Тесты ждут, что `vocabulary_test` существует; если её нет (volume создан до T0.3), выполните `make db-reset`.
- Порт 5432. Если он занят локальным Postgres, остановите его.
- Скрипт из `infra/postgres-init/` выполняется только при первом создании volume; чтобы он
  сработал снова, нужен `make db-reset`.

## Backend

| Команда | Что делает |
| --- | --- |
| `make backend-dev` | FastAPI с автоперезагрузкой на :8000 |
| `make backend-check` | ruff check, ruff format --check, mypy, pytest |
| `make backend-coverage` | pytest с покрытием; падает, если `lexicon`, `books`, `book_qa` или `study` ниже 80% строк (`concurrency = ["greenlet", "thread"]` в `pyproject.toml` нужен, иначе код после `await` SQLAlchemy не учитывается) |
| `make backend-fix` | ruff format и ruff check --fix |
| `make migrate` | `alembic upgrade head` |
| `make migration name=add_book_chunk` | Автогенерация миграции (результат прочитать и поправить) |
| `cd backend && uv add <пакет>` | Добавить зависимость (`--dev` для dev) |
| `cd backend && uv run pytest tests/path -k name` | Выборочный запуск тестов |
| `docker build -t vocab-backend backend` | Сборка production-образа |

Проверка миграции: `alembic upgrade head`, `alembic downgrade -1`, снова `alembic upgrade head`
(из `backend/` через `uv run`).

## Mobile

| Команда | Что делает |
| --- | --- |
| `make mobile-dev` | `expo start` |
| `make mobile-check` | tsc, eslint, steiger, jest |
| `make api-types` | Экспорт OpenAPI из backend и генерация `mobile/src/shared/api/schema.d.ts` |

API на телефоне доступен по LAN-IP компьютера, не по `localhost` (`EXPO_PUBLIC_API_URL` в `mobile/.env`).
Необязательные `EXPO_PUBLIC_SUPPORT_URL` (чат поддержки в Telegram) и `EXPO_PUBLIC_CHANNEL_URL` (канал): ссылки `https://t.me/…`; без них кнопки «Поддержка» и «Канал» в профиле скрыты.

## Evals (платные вызовы OpenAI)

`cd backend && uv run python -m evals run <suite> [--limit N]`, наборы `sense_selection`, `meaning_content`,
`translate_meanings`, `text_translation` и `book_qa`. Проверяемую модель задаёт `OPENAI_MODEL` в команде запуска
(например, `OPENAI_MODEL=gpt-6-luna OPENAI_REASONING_EFFORT=none uv run python -m evals run sense_selection`).
Отчёт пишется в `docs/evals/<набор>-<версия промпта>-<вариант>-<модель>-<дата>.md` (усилие рассуждения из `OPENAI_REASONING_EFFORT` попадает в вариант, например `reasoning-low`): прогоны разных моделей не
перезаписывают друг друга, повторный прогон той же версии, варианта и модели в тот же день перезаписывает файл
(отчёты до 25.12.2026 без модели в имени); для сравнения «до/после» версию промпта повышают, а у `book_qa` ещё и
меняют параметры поиска.
Необязательные переменные в `backend/.env`: `EVAL_JUDGE_MODEL` (модель judge, по умолчанию `OPENAI_MODEL`;
принято `gpt-6.2-sol`: судья сильнее проверяемых моделей и не совпадает с ними, ADR-029),
`EVAL_JUDGE_REASONING_EFFORT` (усилие рассуждения судьи; не задана: поле не отправляется; `gpt-6.2-sol` не
принимает `none`, поэтому судья не берёт `OPENAI_REASONING_EFFORT`), `EVAL_INPUT_PRICE_PER_MILLION` и
`EVAL_OUTPUT_PRICE_PER_MILLION` (цены за миллион
токенов; без обеих цен стоимость в отчёте не считается). Прогон на полном наборе — десятки тысяч токенов.

Набор `book_qa` ходит в реальный API (ответы, эмбеддинги, judge) **и в вашу локальную БД**: ему нужны
проиндексированные демо-книги «Alice's Adventures in Wonderland» и «The Wonderful Wizard of Oz»
(`seed_demo_books`, затем `reindex_books`). Позиции чтения и эталонные абзацы в
`backend/evals/datasets/book_qa.jsonl` заданы цитатами из текста, а не номерами; если цитата не найдена или
встречается дважды, прогон останавливается с понятной ошибкой. Параметры поиска берутся из
`RAG_TOP_K`, `RAG_VECTOR_CANDIDATES`, `RAG_FTS_CANDIDATES`, `RAG_RRF_K` (размер чанка — константа
`MAX_CHUNK_TOKENS`, после её смены нужен `reindex_books`); имя варианта попадает в отчёт и в имя
файла, поэтому прогоны с разными параметрами не перезаписывают друг друга.

## Демо-книги

`cd backend && uv run python -m scripts.seed_demo_books` — скачивает 4 книги из общественного
достояния (Project Gutenberg, зеркала по очереди), разбирает их и создаёт общие демо-книги
(владелец `NULL`, статус `ready`). Повторный запуск ничего не меняет; одна недоступная книга
прерывает загрузку целиком (код выхода 2), нераспознанная книга попадает в отчёт `failed`
(код выхода 1) и обрабатывается заново при следующем запуске, пока она не `ready` — до этого её не
видят пользователи.

## Индексация книг для «Спроси книгу»

Книга после разбора режется на чанки и получает эмбеддинги (`OPENAI_API_KEY`, модель задаётся
`OPENAI_EMBEDDING_MODEL`, по умолчанию `text-embedding-3-small`, 512 измерений). Без ключа книга
всё равно становится `ready`, но без чанков — вопросы к ней будут недоступны. Для книг, которые уже
`ready` (в том числе демо-книг), чанки строятся (и пересобираются) командой
`cd backend && uv run python -m scripts.reindex_books` (только демо-книги и книги владельцев с планом
`premium`, ADR-029); повторный запуск заменяет чанки, а не дублирует их. `seed_demo_books` при наличии ключа индексирует новые книги сразу.

## Русские переводы частых значений (T9.11)

Значения топ-5 000 слов и три главных значения фразовых глаголов без русского перевода переводит
один раз `gpt-6-luna` (`OPENAI_MODEL_FREE`, ADR-036), результат сохраняется в `translation` с
`source = ai` и после этого приложение за ними к ИИ не ходит. Запускается вручную, платный (реальные
вызовы OpenAI):

```bash
cd backend && uv run python -m scripts.translate_frequent_meanings --limit 100 --price-input 0.10 --price-output 0.50
```

Скрипт печатает число значений, запросов и оценку токенов и стоимости и спрашивает подтверждение
(`--yes` пропускает вопрос). `--top-n` меняет границу частоты (5 000 по умолчанию), `--limit` ограничивает
число значений за запуск (сначала фразовые глаголы, потом слова по частоте), цены в долларах за миллион
токенов нужны только для строки со стоимостью (берите их из прайс-листа OpenAI для модели из
`OPENAI_MODEL_FREE`; в примере цены `gpt-6-luna` на 2026-12-27). Повторный запуск берёт только значения
без перевода, поэтому ничего не тратит на уже переведённое и добирает те, что не удались. Отклонённый
запрос из нескольких значений повторяется по одному значению; если ИИ недоступен, запрос просто
считается неудавшимся. Код возврата 1, если часть значений осталась без перевода: у 16 технических
значений (`cat`, манёвр PIT, размер S и подобные) перевод отклоняется каждый раз, потому что проверка
запрещает латиницу, поэтому единица в коде возврата после первых прогонов нормальна. Токены ответов,
отклонённых проверкой, в отчёте не считаются.

## Фоновые задачи

- По умолчанию воркер Procrastinate работает внутри API (`JOBS_RUN_IN_PROCESS=true`,
  `JOBS_WORKER_CONCURRENCY=2` в `backend/.env`).
- Отдельный процесс воркера пока не поддерживается: задачам нужен runtime с сессией БД и
  AI-провайдером, который собирается только в lifespan API (ADR-016).
- Схема Procrastinate ставится миграцией 0002; версия библиотеки закреплена точно, при её
  обновлении добавляется новая ревизия Alembic.

## Mobile

- Expo SDK 58, Expo Router: маршруты лежат в `mobile/app/`, FSD-слои — в `mobile/src/`
  (`app/` внутри `src` — это слой FSD, а не маршруты; корень маршрутов задан в `app.json`).
- Первый запуск: `cd mobile && npm install`, затем `mobile/.env` по образцу `.env.example`
  (`EXPO_PUBLIC_API_URL` — LAN-IP компьютера), `make mobile-dev` из корня репозитория (или `npm start` в
  `mobile/`), QR-код — в Expo Go. Expo Go для SDK 58 требует входа в один и тот же бесплатный
  аккаунт Expo и в приложении, и в CLI (`npx expo login`).
- Скрипты: `npm run typecheck | lint | lint:fsd | test | format`; всё сразу — `make mobile-check`.
- Зависимости с нативной частью — только через `npx expo install` и только из Expo Go (ADR-002).

## AI

- В `backend/.env`: `OPENAI_API_KEY`, `OPENAI_MODEL` (модель плана `premium`, например `gpt-6.1-terra`), необязательно `OPENAI_MODEL_FREE` (модель плана `free`, например `gpt-6-luna`) и `OPENAI_REASONING_EFFORT=none` для моделей GPT-6. Ключ один на все модели.
- Ручная проверка всех AI-функций на реальном API: `cd backend && uv run python -m scripts.ai_smoke`.
  Скрипт делает около 7 платных запросов (порядка нескольких центов) и в CI не запускается.

