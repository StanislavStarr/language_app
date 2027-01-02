# Архитектура

> Продукт — [PRODUCT.md](PRODUCT.md). Почему выбрано именно так — [DECISIONS.md](DECISIONS.md).
> Этот документ описывает **как устроена система**. Если код расходится с документом, сначала
> обсуждается и обновляется документ, потом код.

## 1. Общая схема

```mermaid
flowchart LR
    subgraph Device["Телефон"]
        APP["Expo app<br/>React Native + TS"]
    end
    subgraph Render["Render (free web service)"]
        API["FastAPI"]
        W["Procrastinate worker<br/>(в том же процессе)"]
    end
    subgraph Neon["Neon Postgres (free)"]
        PG[("PostgreSQL<br/>pgvector · pg_trgm · FTS<br/>+ очередь задач")]
    end
    OAI["OpenAI API<br/>Responses + Embeddings"]
    FD["Free Dictionary API<br/>(fallback)"]
    WM["Wikimedia<br/>(mp3 произношения)"]

    APP -- "REST /api/v1 + JWT" --> API
    APP -- "аудио по URL" --> WM
    API --> PG
    W --> PG
    API --> OAI
    W --> OAI
    API --> FD
```

- **Модульный монолит.** Один backend-сервис, одна база. Микросервисов нет.
- **PostgreSQL — единственное хранилище:** данные, лексикон, векторы, полнотекстовый поиск,
  очередь фоновых задач, лимиты. Redis нет.
- Backend — источник истины для всех долгоживущих данных. На устройстве только токен, настройки
  читалки и кэш TanStack Query.

## 2. Репозиторий

```text
language_app/
├── CLAUDE.md                 # правила для агента (общие)
├── .claude/                  # skills, agents, hooks, settings
├── backend/                  # FastAPI, Python 3.13, uv
│   ├── CLAUDE.md
│   ├── app/
│   ├── alembic/
│   ├── tests/
│   ├── evals/                # eval-наборы и раннер AI-функций
│   ├── scripts/              # импорт лексикона, демо-книг, неправильных глаголов
│   └── pyproject.toml
├── mobile/                   # Expo (React Native), TypeScript, FSD
│   ├── CLAUDE.md
│   ├── app/                  # маршруты Expo Router (тонкие файлы)
│   └── src/                  # FSD-слои
├── infra/
│   ├── docker-compose.yml    # локальный Postgres с pgvector
│   └── render.yaml           # Render Blueprint
├── docs/
│   ├── PRODUCT.md  ARCHITECTURE.md  DECISIONS.md  backlog.md
│   ├── plan/                 # фазы и задачи для Claude Code
│   └── evals/                # отчёты прогонов eval
└── .github/workflows/        # CI
```

## 3. Стек

### Backend

| Область | Выбор |
| --- | --- |
| Язык и пакеты | Python 3.13, `uv` (`pyproject.toml` + `uv.lock`) |
| Web | FastAPI, Pydantic v2, pydantic-settings |
| БД | PostgreSQL 17, SQLAlchemy 2.x async + `psycopg` 3 (один драйвер и для ORM, и для Procrastinate), Alembic |
| Расширения БД | `vector` (pgvector), `pg_trgm`, `fuzzystrmatch`, встроенный FTS (`tsvector`) |
| Фоновые задачи | Procrastinate (очередь в PostgreSQL), воркер в процессе API |
| NLP | spaCy `en_core_web_sm` (закреплён wheel-ссылкой в `pyproject.toml`) — лемматизация, части речи, деление на предложения; пайплайн без парсера и NER (`senter` для границ предложений) |
| Парсинг книг | `ebooklib` (EPUB), `defusedxml` + `lxml` (FB2, XHTML), `selectolax` (HTML → текст), `charset-normalizer` (TXT) |
| AI | OpenAI Python SDK: Responses API со structured outputs, Embeddings (`text-embedding-3-small`, 512 измерений). Имя модели — только из настроек |
| HTTP-клиент | `httpx` с таймаутами |
| Логи | `structlog`, JSON, correlation ID |
| Качество | `ruff` (lint + format, PEP 8), `mypy --strict`, `pytest`, `pytest-asyncio` |

### Mobile

| Область | Выбор |
| --- | --- |
| Платформа | Expo (последний SDK, который поддерживает Expo Go), React Native, TypeScript strict |
| Навигация | Expo Router (маршруты в `mobile/app/`) |
| Архитектура | Feature-Sliced Design в `mobile/src/` |
| Серверное состояние | TanStack Query |
| Клиентское состояние | Zustand (сессия обучения, выделение фразы, настройки читалки) |
| API | `openapi-typescript` (типы из OpenAPI FastAPI) + `openapi-fetch`; чтение (GET) обрывается через 20 с и повторяется как сетевая ошибка (паузы 2, 4, 8, 16, 30, 30 с), запись и ответы ИИ без своего таймаута |
| Формы | `react-hook-form` + `zod` |
| Списки | `@shopify/flash-list` |
| Уведомления | Zustand-хранилище `showNotice` + `NoticeHost` (нижняя карточка `BottomNotice`, с кнопкой действия или без); удаление слова, темы и книги — `deleteWithUndo`: элемент скрывается, `DELETE` уходит через 6 секунд, если не нажата «Отменить», либо сразу, если уведомление закрыто касанием или смахиванием (`onDismiss` в `showNotice`; истечение времени `onDismiss` не вызывает) |
| Нижние панели | `@gorhom/bottom-sheet` (на `react-native-reanimated` + `react-native-gesture-handler`) |
| Нативное | `expo-secure-store`, `expo-document-picker`, `expo-audio`, `expo-speech`, `expo-crypto`, `expo-application` |
| Озвучка слов | `AudioButton` (`entities/lexeme`): запись `audio_url` через `expo-audio`, а если записи нет — системный голос `expo-speech` (`en-US`, своя аудиосессия `useApplicationAudioSession: false`, иначе iOS обрывает речь вместе со сменой сессии плеера). В любой момент звучит только один звук: общая блокировка `startPlayback`; она снимается по событию конца или по таймауту (длина записи + 1 с, для речи 3 с + 150 мс на символ), потому что события конца иногда теряются. Пока звук идёт, на кнопке значок динамика. Перед повтором записи ждём `seekTo(0)`, перед речью вызываем `stop()` |
| Стили | `StyleSheet` + дизайн-токены в `shared/ui/theme` |
| Тесты | `jest-expo`, `@testing-library/react-native` |
| Линт | ESLint (flat config) + Prettier + `steiger` (линтер FSD) |

**Жёсткое ограничение:** только библиотеки, работающие в Expo Go (см. DECISIONS ADR-002).

## 4. Backend: модули

```text
backend/app/
├── main.py                  # create_app(): middleware, роутеры, обработчики ошибок, lifespan
├── api.py                   # сборка APIRouter /api/v1
├── core/                    # инфраструктура без бизнес-смысла
│   ├── config.py            # Settings (pydantic-settings)
│   ├── database.py          # engine, async session, Base
│   ├── security.py          # JWT, хэширование секретов
│   ├── errors.py            # AppError и маппинг в HTTP
│   ├── logging.py           # structlog, correlation ID
│   ├── jobs.py              # Procrastinate App, запуск воркера в lifespan
│   └── rate_limit.py        # лимит частоты запросов (in-memory, один инстанс)
├── modules/
│   ├── auth/                # регистрация, вход, сессии, коды из писем
│   ├── users/               # профиль, onboarding, удаление аккаунта
│   ├── languages/
│   ├── lexicon/             # Lexeme, LexemeForm, Meaning, Translation, MeaningContent, lookup
│   ├── vocabulary/          # UserVocabularyItem
│   ├── collections/
│   ├── enrichment/          # подготовка карточки (задача + сервис)
│   ├── books/               # загрузка, парсинг, главы, абзацы, прогресс чтения
│   ├── book_qa/             # чанки, индексация, гибридный поиск, ответы (RAG)
│   ├── study/               # сессии и упражнения
│   ├── irregular_verbs/
│   ├── usage/               # суточные лимиты AI и загрузок
│   └── events/              # продуктовая аналитика
└── integrations/
    ├── ai/                  # AIProvider protocol, OpenAI, промпты по фичам с версиями
    ├── embeddings/          # EmbeddingProvider protocol, OpenAI
    ├── dictionary/          # FreeDictionaryProvider (fallback)
    └── nlp/                 # TextAnalyzer (spaCy): split_sentences, lemma_candidates, normalize_text
```

Типовой модуль: `router.py`, `schemas.py`, `models.py`, `repository.py`, `service.py`,
`exceptions.py`, `dependencies.py`, `jobs.py` — **только те файлы, которые нужны**.
Слои и направление зависимостей:

```text
router (HTTP) → service (use cases, транзакции) → repository (SQL) → models
                      ↘ integrations (через Protocol)
jobs (Procrastinate) → service
```

Правила слоёв — в `backend/CLAUDE.md`.

## 5. Модель данных

Типы: `uuid` — для сущностей пользователя, `bigint` — для общих справочных данных.
Все таблицы имеют `created_at`; изменяемые — `updated_at`.

### 5.1. Пользователь

| Таблица | Поля | Ограничения |
| --- | --- | --- |
| `user` | `id uuid`, `native_language_id`, `learning_language_id`, `cefr_level`, `answer_language` (`en_simple`\|`ru`), `plan` (`free`\|`premium`, по умолчанию `free`, ADR-029), `onboarding_completed_at?` | |
| `auth_identity` | `id`, `user_id`, `provider` (`email`), `external_id` (адрес в нижнем регистре), `secret_hash?` (argon2id), `verified_at?` | unique (`provider`, `external_id`) |
| `auth_session` | `id`, `user_id` (CASCADE), `family_id`, `token_hash` (sha256 refresh-токена), `created_at`, `last_used_at`, `expires_at`, `rotated_at?`, `revoked_at?` | unique (`token_hash`), индексы `user_id`, `family_id`; одна строка на выданный refresh-токен, цепочка ротации — общий `family_id` |
| `email_code` | `id`, `user_id` (CASCADE), `email`, `purpose` (`verify_email`\|`reset_password`), `salt`, `expires_at`, `attempts`, `consumed_at?`, `sent_at?` | индекс `user_id`; код в таблице не хранится: он вычисляется как `HMAC(JWT_SECRET, salt)` по модулю 10⁶, поэтому ни в строке, ни в аргументах задачи его нет |
| `auth_attempt` | `id`, `key_hash` (HMAC от «адрес + IP»), `attempted_at` | индексы `key_hash`, `attempted_at`; неудачные входы за последние 15 минут, старые строки удаляются при новой неудаче |
| `daily_usage` | `user_id`, `day date`, `kind` (`ai_lookup`, `enrichment`, `text_translation`, `book_question`, `book_upload`), `count` | PK (`user_id`, `day`, `kind`) |
| `ai_daily_tokens` | `day date`, `tokens bigint` | PK (`day`); глобальный счётчик токенов OpenAI за сутки UTC |
| `product_event` | `id`, `user_id?`, `name`, `payload jsonb` | индекс (`name`, `created_at`), `user_id` (CASCADE при удалении пользователя) |

### 5.2. Лексикон (общие данные)

| Таблица | Поля | Ограничения и индексы |
| --- | --- | --- |
| `language` | `id`, `code`, `name` | unique `code` |
| `lexeme` | `id`, `language_id`, `text`, `normalized_text`, `type` (`word`\|`phrase`), `ipa?`, `audio_url?`, `frequency_rank?`, `source` (`wiktionary`\|`free_dictionary`\|`ai`) | unique (`language_id`, `normalized_text`); GIN trgm на `normalized_text` |
| `lexeme_form` | `id`, `lexeme_id`, `form_normalized`, `tags text[]` | unique (`lexeme_id`, `form_normalized`); индекс `form_normalized` |
| `meaning` | `id`, `lexeme_id`, `part_of_speech`, `gloss` (короткое англ. описание из словаря), `sense_order`, `source`, `source_external_id?` | индекс (`lexeme_id`, `sense_order`) |
| `translation` | `id`, `meaning_id`, `language_id`, `text`, `source` (`wiktionary`\|`ai`) | unique (`meaning_id`, `language_id`, `text`) |
| `meaning_content` | `id`, `meaning_id`, `cefr_level`, `definition?`, `example?`, `status`, `provider`, `model`, `prompt_version`, `generated_at?` | unique (`meaning_id`, `cefr_level`, `prompt_version`) |
| `sense_selection` | `id`, `lexeme_id`, `context_hash`, `selected_meaning_id?`, `contextual_translation?`, `confidence`, `model`, `prompt_version` | unique (`lexeme_id`, `context_hash`, `prompt_version`) |
| `irregular_verb` | `id`, `base_lexeme_id`, `past_simple`, `past_participle`, `form_pattern` (`AAA`\|`ABB`\|`ABA`\|`ABC`), `*_audio_url?`, `translation` | unique `base_lexeme_id`; check на `form_pattern` |
| `phrasal_verb` | `id`, `lexeme_id`, `base_verb`, `particle`, `frequency_rank`, `created_at` | unique `lexeme_id` (cascade); check `frequency_rank > 0` |

Значения перечислений (varchar + CHECK): `part_of_speech` — `noun`, `verb`, `adj`, `adv`, `pron`, `prep`,
`conj`, `det`, `intj`, `num`, `particle`, `phrase`, `other`; `meaning_content.status` — `pending`, `ready`,
`failed`; `confidence` — число от 0 до 1. Уровни CEFR (`CefrLevel`) лежат в модуле `languages`.

`sense_selection` хранит только **хэш** предложения, но не сам текст: кэш общий, а текст книги личный.

### 5.3. Словарь пользователя

| Таблица | Поля | Ограничения |
| --- | --- | --- |
| `user_vocabulary_item` | `id uuid`, `user_id`, `meaning_id`, `source_type` (`manual`\|`book`), `book_id?` (SET NULL), `paragraph_id?` (SET NULL), `source_context?` (≤ 500), `context_translation?`, `personal_note?`, `meaning_content_id?`, `enrichment_status`, `study_count`, `last_studied_at?` | unique (`user_id`, `meaning_id`) |
| `collection` | `id uuid`, `user_id?`, `name`, `description?`, `is_system` | unique (`user_id`, `name`) |
| `collection_item` | `collection_id`, `user_vocabulary_item_id` | PK пары |

`enrichment_status`: `pending` → `enriching` → `ready` \| `partial` \| `failed`.

`book_id` и `paragraph_id` — обычные колонки без внешних ключей до появления таблиц книг (T3.x).
Системные коллекции (`is_system`, `user_id` NULL) пока не создаются. Число коллекций у пользователя
ограничено (50).

### 5.4. Книги

| Таблица | Поля | Ограничения и индексы |
| --- | --- | --- |
| `book` | `id uuid`, `owner_user_id?` (NULL = демо-книга), `title`, `author?`, `format` (`epub`\|`fb2`\|`txt`), `status` (`uploaded`\|`parsing`\|`indexing`\|`ready`\|`failed`), `error_code?`, `file_sha256`, `chapter_count`, `paragraph_count`, `word_count` | unique (`owner_user_id`, `file_sha256`) |
| `book_upload` | `book_id`, `content bytea` | временно, удаляется после парсинга |
| `book_cover` | `book_id` (PK, FK, cascade), `content bytea` (JPEG ≤ 300×450, ~15–60 КБ), `created_at` | обложка из файла EPUB или FB2; у `book` есть флаг `has_cover` |
| `book_chapter` | `id`, `book_id`, `chapter_index`, `title` | unique (`book_id`, `chapter_index`) |
| `book_paragraph` | `id bigint`, `book_id`, `chapter_id`, `position` (сквозной номер в книге), `text`, `sentence_spans int[]` (пары start/end) | unique (`book_id`, `position`) |
| `reading_progress` | `user_id`, `book_id`, `paragraph_position` | PK (`user_id`, `book_id`) |
| `bookmark` | `id uuid`, `user_id` (cascade), `book_id` (cascade), `paragraph_id` (FK `book_paragraph`, cascade), `char_start`, `char_end` (кодпоинты, `char_start < char_end`), `comment?` (≤ 300), `created_at`, `updated_at` | индекс (`user_id`, `book_id`); закладка личная, фрагмент не хранится (текст берётся из абзаца) |
| `book_chunk` | `id bigint`, `book_id`, `chapter_id`, `start_position`, `end_position`, `text`, `embedding vector(512)`, `search_vector tsvector` (generated, `english`) | HNSW (`embedding vector_cosine_ops`); GIN (`search_vector`); индекс (`book_id`, `end_position`) |
| `book_series` | `id uuid`, `owner_user_id`, `title` | индекс (`owner_user_id`) |
| `book_series_item` | `series_id`, `book_id`, `owner_user_id`, `position` (порядок томов) | PK (`series_id`, `book_id`); unique (`owner_user_id`, `book_id`) — книга в серии пользователя одна; unique (`series_id`, `position`) |
| `book_question` | `id uuid`, `user_id`, `book_id`, `question`, `answer`, `answer_language` (`en_simple`\|`ru`), `reading_position`, `citations jsonb` (снимок `[{chunk_id, chapter_title, paragraph_position, snippet}]`: чанки пересоздаются при переиндексации, поэтому id не хранятся отдельно), `found_in_text`, `model`, `prompt_version`, `input_tokens`, `output_tokens`, `created_at` (`clock_timestamp()`) | индекс (`user_id`, `book_id`, `created_at`) |

### 5.5. Обучение

| Таблица | Поля |
| --- | --- |
| `study_session` | `id uuid`, `user_id`, `collection_id?`, `kind` (`vocabulary`\|`irregular_verbs`), `status` (`active`\|`completed`\|`abandoned`), `current_stage` (`introduction`, `matching`, `sentence`, `definition`, `vanish`, `assemble` — для слов; `introduction`, `suitcase`, `forms`, `past_simple` — для неправильных глаголов), `stage_state jsonb`, `stages jsonb?` (упорядоченный список этапов слов, выбранный при запуске; `NULL` у старых сессий и у неправильных глаголов — действует порядок по умолчанию), `started_at`, `completed_at?` |
| `study_session_item` | `session_id`, `user_vocabulary_item_id?`, `irregular_verb_id?`, `position` |

У пользователя не больше одной активной сессии (частичный unique-индекс по `user_id` при `status = 'active'`).

## 6. Пайплайны

### 6.1. Импорт лексикона (один раз, локально)

```text
kaikki.org raw Wiktextract JSONL (.gz) ──► scripts/import_lexicon.py
   1. оставить lang_code = "en" и леммы из частотного списка (top N, по умолчанию 60 000)
   2. lexeme: слово, IPA (первая US/UK), mp3_url произношения
   3. lexeme_form: формы (went → go, books → book) из поля forms / form_of
   4. meaning: senses → gloss, part of speech, порядок; не больше 8 значений на часть речи
   5. translation: переводы на русский, привязанные к sense, если есть
   6. фразы (phrasal verbs, idioms) из того же дампа — type = phrase
   └► upsert батчами, идемпотентно (повторный запуск не дублирует)
```

Источник — «сырой» дамп `raw-wiktextract-data.jsonl.gz` (3 ГБ): общий английский дамп kaikki теряет
большую часть переводов (см. `docs/spikes/lexicon-coverage.md`). Английские строки отбираются по
`"lang_code": "en"`; пропускаются `pos = name` и слова не из a–z; при совпадении записей по
нижнему регистру выигрывают записи с точным написанием (`go`, а не `GO`). Правила отбора:

- значения: не больше 8 на часть речи, выбираются по кругу из всех статей слова (этимологий), чтобы
  редкие, но важные значения («берег реки» у `bank`) не вытеснялись первой статьёй; стабильный ключ
  значения — `source_external_id = sha1(часть речи + gloss)[:16]`, уникальный в пределах лексемы;
- переводы: русские, не больше 5 на значение; подпись `sense` привязывается к значению по
  совпадению слов, иначе к ближайшему по общим словам, иначе отбрасывается (единственное значение
  статьи принимает перевод без совпадения);
- формы: из `forms` и записей `form_of`, без форм без букв;
- фразы: фразовые глаголы, идиомы и прочие фразы, у которых все слова входят в топ-30 000. Глагол
  считается фразовым по категории Wiktionary `English phrasal verbs` или по последнему слову из
  списка частиц; выражения из `scripts/data/phrasal_verbs.json` импортируются принудительно (ADR-030).
- таблица `phrasal_verb` (курируемый список для страницы «Фразовые»): `scripts/import_phrasal_verbs.py`
  связывает выражения с лексемами, отсутствующие попадают в отчёт.

Фактический результат при N = 60 000 (прогон 2026-11-28): 55 577 лексем (36 498 слов, 19 079 фраз),
107 865 форм, 171 789 значений, 81 141 перевод (у 24,6% значений), 94 МБ, около 3 минут.
Импорт идемпотентен: повторный запуск ничего не меняет (строки обновляются только при изменении),
`id` значений сохраняются. Импорт только добавляет и обновляет: устаревшие значения и формы не
удаляются (ADR-014).

Русские переводы значений добавляет разовый пакетный перевод ИИ (T9.11, ADR-036): значения без перевода
у слов с `frequency_rank` ≤ 5 000 и три главных значения фразовых глаголов переводит `OPENAI_MODEL_FREE`
(`scripts/translate_frequent_meanings.py`, `lexicon/bulk_translation.py`), результат лежит в `translation`
с `source = ai`. Прогон 2026-12-27: 22 231 значение, 44 532 перевода, около 0,41 USD; значений с переводом
стало 64 724 из 172 908 (37,4%). Отчёт и выборка: `docs/spikes/ru-translation-batch.md`.

Память на Render (512 МБ): приложение ≈ 82 МБ, с импортом spaCy ≈ 125 МБ, с загруженной моделью
≈ 150–180 МБ. Пик при `split_sentences` растёт с размером текста: 5 000 символов — 157 МБ, 20 000 —
225 МБ, 50 000 — 322 МБ, 100 000 — 548 МБ (больше лимита). Поэтому текст разбивается по абзацам и
главам: лимиты `MAX_TEXT_LENGTH` = 20 000 символов для `split_sentences` и `MAX_SENTENCE_LENGTH` =
2 000 для `lemma_candidates`.

Запускается с машины разработчика против Neon (`DATABASE_URL`), не на Render: там 512 МБ памяти.
Отчёт импорта: сколько лемм, доля значений с русским переводом, размер таблиц. Цель — лексикон
не больше 300 МБ. Атрибуция Wiktionary (CC BY-SA) — на экране «О приложении».

### 6.2. Lookup слова

Вход — одна из двух форм (discriminated union по `source`):

- `manual`: `{text, context_sentence?}`;
- `book`: `{book_id, paragraph_id, char_start, char_end}`. Сервер сам берёт текст абзаца и
  предложение — клиенту не доверяем и не гоняем текст по сети.
  Смещения — в символах (code points) абзаца, как его отдаёт `GET /books/{id}/chapters/…`. Выделение
  обрезается по краям, не больше 2 слов, а три только у фразового глагола из списка `phrasal_verb` (по тексту или форме из `lexeme_form`; иначе 422 `phrase_not_allowed`; словарь хранит слова и выражения, не предложения) и 100 символов (иначе 422 `invalid_span`), предложение берётся из
  `sentence_spans` (длиннее 500 символов — окно вокруг выделения), фраза через границу предложения —
  422 `phrase_crosses_sentence`; абзац не из этой книги — 404 `paragraph_not_found`, книга не готова —
  409 `book_not_ready`.

```text
1. Цель и контекст: manual → text + context_sentence; book → срез абзаца + предложение по sentence_spans
2. Нормализация: lower, trim, схлопывание пробелов, типографские апострофы → '
3. Кандидаты лемм:
   word   → spaCy lemma+POS в контексте ∪ lexeme_form(form_normalized) ∪ сама форма
   phrase → нормализованная фраза; затем вариант с леммой первого слова ("looked forward to" → "look forward to")
4. Поиск lexeme в БД по кандидатам (приоритет: совпадение POS из spaCy)
5. Не найдено → FreeDictionaryProvider → сохранить lexeme/meanings (source = free_dictionary)
6. Не найдено → typo-подсказка (только для одного слова, не для фразы): кандидаты по pg_trgm similarity ≥ 0.2 по lexeme.normalized_text, остаются слова с расстоянием Левенштейна ≤ 2 (≤ 1 для слов до 4 букв) или similarity ≥ 0.35; порядок: слова, звучащие так же (`metaphone`), затем по частоте, остальные по расстоянию, частоте и similarity; для слова, найденного не в Wiktionary, подсказка возвращается вместе со значениями
7. Не найдено → AI fallback значений (с контекстом, если есть; вызывается и при наличии typo-подсказки) → lexeme/meanings (source = ai); подсказка возвращается вместе со значениями ИИ, как и для слов из Free Dictionary (одинаково при первом и повторном поиске)
8. Есть значения без русского перевода → AI-перевод батчем, сохранить translation (source = ai)
9. Есть контекст и значений > 1 → выбор значения (кэш sense_selection по lexeme + sha256(контекст) + версия промпта)
10. Ответ: lexeme (text, lemma, ipa, audio_url), recommended {meaning_id, contextual_translation, confidence}?,
    meanings[0:3], has_more, user_meaning_ids (уже в словаре), typo_suggestion?,
    context_sentence (предложение: для book — выбранное сервером, для manual — присланное клиентом)
```

AI-шаги 7–9 одного запроса учитываются одной единицей суточного лимита `ai_lookup`, которая
списывается при первом AI-шаге (списание коммитится отдельно, ADR-013). При исчерпании лимита lookup
работает без AI: только словарные значения, без рекомендации, в ответе `ai_limited: true`.
План `free` (ADR-029) использует из этих шагов только выбор значения (шаг 8, 15 единиц в день на базовой модели): значения от AI для слова вне словаря (шаг 7) и перевод значений без перевода (шаг 9) выполняются только для `premium`, у `free` они молча пропускаются, `ai_limited` остаётся `false`, единица не списывается.
Ошибки AI не ломают lookup (деградация без AI; невалидный ответ повторяется один раз). Слово,
не найденное нигде, возвращается как `lexeme: null` с пустым списком значений (HTTP 200).
`user_meaning_ids` пуст до T2.8.

Дополнительные эндпоинты: `GET /lexemes/{id}/meanings?offset=&limit=` (страница значений, `has_more`)
и `POST /lexemes/{id}/ai-meanings {context_sentence?}` — ещё значения от AI (только `premium`, у `free` 403 `plan_required`; одна единица `ai_lookup`;
429 при исчерпании лимита, 503 `ai_temporarily_unavailable`, 404 `lexeme_not_found`). Конкурентные
вызовы сериализуются `pg_advisory_xact_lock(lexeme_id)`.

`POST /lexemes/translate {book_id, paragraph_id, char_start, char_end}` — перевод выделенного фрагмента книги
без сохранения: до 100 символов, любое число слов (выбор текста тот же, что у lookup, без ограничения слов).
ИИ (`translate_text`) возвращает один русский перевод; в таблицы лексикона ничего не пишется. Списывается одна
единица `text_translation` (3 в день у `free`, 50 у `premium`; 429 `usage_limit_exceeded`), нет ИИ или он не ответил — 503 `ai_temporarily_unavailable`.
Сохранение слова (`POST /vocabulary`: из книги — по выделенному тексту, вручную — по тексту лексемы значения) принимает не больше 2 слов, три — только для фразового глагола из списка (422 `phrase_not_allowed`); то же правило у `POST /lexemes/lookup`.

`POST /lexemes/quick-translation {book_id, paragraph_id, char_start, char_end}` — короткий перевод одного слова
из книги только по базе: выбор текста тот же, не больше одного слова; лемма и часть речи из spaCy, поиск
лексемы как у lookup (`LexemeFinder`), ответ `{text, translation}` с первым русским переводом первого значения,
у которого он есть, или `translation = null`. Free Dictionary и ИИ не вызываются, `ai_lookup` не списывается,
в таблицы ничего не пишется.

### 6.3. Сохранение слова и подготовка карточки

Сохранение слова (`POST /vocabulary`) ИИ не вызывает и задачу не ставит: элемент создаётся в статусе
`pending`. Карточку (определение на уровне профиля, пример, перевод значения) готовят, когда слово
открывают для обучения: клиент вызывает `POST /vocabulary/{id}/enrichment` (202,
`{enrichment_status}`) и опрашивает `GET /vocabulary/{id}` (ADR-029). Задача получает сессию и AI
через runtime (ADR-016); обогащение работает на продвинутой модели `OPENAI_MODEL` у обоих планов (`enrichment_provider`), у `free` меньше суточный лимит. Карточка
(`GET /vocabulary/{id}`, список) собирается батчем: элементы, значения/леммы/переводы/`meaning_content`
через `MeaningCatalog` и темы — константное число запросов.

```text
POST /vocabulary {meaning_id, collection_ids, source, context_translation?}
  → транзакция: user_vocabulary_item (pending) + collection_item

POST /vocabulary/{id}/enrichment   (строка слова блокируется FOR UPDATE)
  1. чужое слово → 404; статус enriching и обновлён не более 10 минут назад → вернуть как есть, без списания
  2. в базе уже есть перевод на родной язык и meaning_content для уровня профиля → статус ready,
     слово привязывается к содержимому этого уровня, ИИ и лимит не нужны (так же после смены уровня)
  3. иначе: нет продвинутого провайдера → 503; статус enriching; списывается одна единица
     `enrichment` (403 `plan_required`, если вид закрыт для плана; 429, если лимит исчерпан,
     тогда статус не меняется); после commit ставится задача enrich_vocabulary_item
  Единица списывается в запросе, поэтому повторы задачи после ошибки ИИ её не списывают;
  enriching старше 10 минут считается зависшим и запускается заново. Смена уровня в профиле
  ничего не запускает: новое содержимое готовится при следующем открытии слова.

POST /vocabulary/prepare-for-study {item_ids} | {count, collection_id?}   (202)
  - то же самое для набора слов: {item_ids} — выбранные слова по порядку, {count} — первые `count` слов
    в порядке занятия (study_count, last_studied_at, id; необязательная тема);
  - для каждого слова выполняется логика запроса выше; лимит исчерпан → остановка, в ответе
    `limit_reached: true` и статусы уже обработанных слов (429 не бросается); закрыто для плана → 403,
    нет провайдера → 503; максимум 50 слов;
  - клиент вызывает это при старте занятия (экран «Занятие»), раз в 3 с (до 90 с) опрашивает один запросом
    `POST /vocabulary/enrichment-statuses {item_ids}` (только чтение, статусы своих слов; не запускает
    обогащение и не списывает лимит; один запрос на раунд из-за лимита частоты 60 в минуту), пока есть
    `enriching`, и запускает занятие только со словами `ready`/`partial`; сбой отдельного опроса не прерывает
    подготовку, уход с экрана останавливает её.

job enrich_vocabulary_item:
  1. статус enriching
  2. перевод значения на русский есть? нет → AI-перевод
  3. meaning_content для (meaning, cefr пользователя, текущая версия промпта):
       INSERT … ON CONFLICT DO NOTHING (status = pending)
       pg_advisory_xact_lock(meaning_id, cefr) → кто первый, тот генерирует; остальные ждут/переиспользуют
  4. валидация (определение без целевого слова, пример содержит слово, длины)
  5. статус: всё есть → ready; чего-то нет → partial; критичная ошибка → failed
  итог: перевод и контент есть → `ready`; одно из двух → `partial`; ничего → `failed`
  ретраи: до 3 повторов, экспоненциальная задержка, только при временной недоступности AI; на последнем
  запуске фиксируется `partial`/`failed`; задача идемпотентна (готовое не пересоздаётся)
```

### 6.4. Загрузка и обработка книги

```text
POST /books (multipart, ≤ 10 МБ, расширение и сигнатура файла проверяются)
  → sha256; дубликат у этого пользователя → вернуть существующую книгу
  → book (uploaded) + book_upload(bytes) → defer parse_book

job parse_book:
  1. parsing; выбрать парсер по формату
     EPUB: zip-архив — лимит распакованного размера (защита от zip bomb), spine-порядок,
           XHTML через defusedxml → блоки текста; заголовки → главы
     FB2:  defusedxml, <section>/<title>/<p>
     TXT:  charset-normalizer → текст; главы по заголовкам вида "CHAPTER X", "Chapter 1", римские цифры;
           иначе куски по ~3000 слов
  2. нормализация: пробелы, переносы строк внутри абзаца, пустые абзацы, мусор (номера страниц)
  3. проверка языка: доля английских стоп-слов ≥ порога, иначе failed(not_english)
  4. sentence_spans для каждого абзаца (spaCy `senter`, текст не длиннее 20 000 символов за вызов)
  5. insert chapters + paragraphs батчами; счётчики; обложка (если нашлась) в book_cover; удалить book_upload
  6. индексация только для плана `premium` (ADR-029): у владельца с подпиской (и у демо-книги) статус
     indexing → defer index_book; у `free` книга сразу `ready` без чанков и без вызова эмбеддингов

job index_book:
  1. чанки: последовательные абзацы одной главы, 200–400 токенов, перекрытие — 1 абзац
  2. эмбеддинги батчами по 64 (EmbeddingProvider, 512 измерений)
  3. insert book_chunk → статус ready
```

Книга без чанков у подписчика (загружена на `free`, подписка оформлена позже) индексируется в фоне при
ближайшем `GET /books/{id}` её владельца: статус `ready` → `indexing` под блокировкой строки и defer
index_book; массовой индексации при смене плана нет, до готовности вопрос отвечает 409 `book_not_indexed`.

Детали индексации: токены чанкера оцениваются как слова × 1,3 (без `tiktoken`); абзац длиннее 400
токенов — отдельный чанк без перекрытия; перекрытие не переходит границу главы; чанки книги
заменяются целиком в одной транзакции с переводом в `ready`, поэтому повтор задачи безопасен. Если
эмбеддинги не настроены (нет ключа), книга становится `ready` без чанков. После последней неудачной
попытки индексации книга получает статус `failed` с `processing_failed`.

Ошибки получают `error_code`: `unsupported_format`, `corrupted_file`, `too_large`, `not_english`,
`empty_book`, `processing_failed`. Клиент показывает понятный текст по коду.

### 6.5. Читалка

- `GET /books/{id}/cover` — обложка книги (`image/jpeg`, `Cache-Control: private, max-age=86400`); 404 `book_cover_not_found`, если у книги её нет; доступ как у самой книги; лимит запросов в минуту не действует (экран с полкой запрашивает по обложке на книгу). `BookResponse.has_cover` говорит, есть ли обложка.
- `GET /books/{id}/toc` — главы с `start_position` и `paragraph_count`.
- `GET /books/{id}/chapters/{chapter_index}` — абзацы главы (`id`, `position`, `text`). Читать можно со
  статуса `indexing`; раньше — 409 `book_not_ready`. Глава не больше 400 абзацев: более длинные
  режутся при разборе на «Название (part N)». Демо-книги видны всем только в статусе `ready`.
- Клиент делит текст абзаца на токены сам (`entities/book/lib/tokenize-paragraph.ts`): слова,
  апострофы, дефисы, пунктуация. Виды токенов: `word`, `number`, `punct`, `space`. Для каждого токена хранит
  `charStart`/`charEnd` в code points (как Python на бэкенде) — они уходят в lookup.
- Слова в тексте не подсвечиваются. Каждый абзац — нередактируемый `TextInput` (нативное выделение); выделение слова или фразы показывает нижнюю карточку «Найти значение», которая скрывается коротким тапом, прокруткой и после поиска (на iOS при этом сбрасывается и нативное выделение). Системное меню выделения скрыто только на iOS: на Android без него выделение сбрасывается.
- `BookResponse` отдаёт `paragraph_position` (сохранённая позиция чтения) и `progress_percent`; по ним клиент
  восстанавливает место чтения и показывает прогресс.
- `GET /books/{id}/bookmarks` — закладки пользователя в книге (не больше 200) по порядку в тексте: `id`, `paragraph_id`, `char_start`, `char_end`, `text` (сам фрагмент), `comment`, `chapter_index`, `paragraph_position`, `progress_percent`, `created_at`. `POST /books/{id}/bookmarks {paragraph_id, char_start, char_end, comment?}` (фрагмент обрезается по пробелам, не длиннее 300 символов, внутри абзаца; пустой комментарий хранится как `null`), `PATCH /books/{id}/bookmarks/{bookmark_id} {comment}`, `DELETE` (204). Книга должна быть видна пользователю (демо-книги тоже), для создания читаемой; закладки в одной книге не пересекаются, на книгу не больше 200 (проверка под advisory-блокировкой). Ошибки: `bookmark_not_found` (404), `invalid_bookmark_span` (422), `bookmark_overlaps` (409), `bookmark_limit_reached` (409).
- `PUT /books/{id}/progress {paragraph_position}` — debounce 2 секунды на клиенте; допустимо
  `0 ≤ позиция < paragraph_count`, иначе 422 `invalid_progress_position`; у каждого пользователя свой
  прогресс, в том числе в демо-книгах.

### 6.6. «Спроси книгу» (RAG)

```text
POST /books/{id}/questions {question (≤ 300), answer_language}
  1. лимит book_question
  2. P = reading_progress.paragraph_position с сервера (не из запроса)
  3. эмбеддинг вопроса (512)
  4. гибридный поиск только по чанкам с end_position ≤ P:
       vector: ORDER BY embedding <=> q LIMIT 20
       fts:    websearch_to_tsquery('english', question) ORDER BY ts_rank_cd LIMIT 20
       RRF (k = 60) → top 6
  5. LLM (structured output):
       {answer, found_in_text: bool, cited_chunk_ids: [..]}
       системный промпт: отвечать только по фрагментам; если ответа нет — found_in_text = false;
       язык и сложность — по answer_language и CEFR; история — последние 3 пары вопрос–ответ
  6. валидация: cited_chunk_ids ⊆ переданных; иначе удалить лишние; пусто при found_in_text = true → found_in_text = false
  7. сохранить book_question; ответ: answer, found_in_text, citations [{chunk_id, chapter_title, paragraph_position, snippet}]
```

Детали: книга не `ready` или без чанков → 409 `book_not_indexed`; попытка списывается до вызова модели (при сбое не
возвращается); нет эмбеддингов, нет ключа AI, сбой или дважды невалидный ответ модели → 503
`ai_temporarily_unavailable`, вопрос не сохраняется; если до позиции чтения нет ни одного чанка, модель
не вызывается, ответ фиксированный («В прочитанной части книги ответа нет.»), `found_in_text = false`.
`paragraph_position` ссылки — начало чанка. Фильтр строгий: чанк, внутри которого находится читатель,
в поиск не попадает. Серии (T5.6): `POST/GET /book-series`, `GET/PUT/DELETE /book-series/{id}` (PUT заменяет название и весь
упорядоченный список книг; до 20 книг, до 10 серий на пользователя; в серию можно включать любые
видимые пользователю книги, в том числе демо). Вопрос к тому N ищет в предыдущих томах серии целиком
(считаются прочитанными) и в самом томе до позиции чтения; более поздние тома, другие серии и книги
вне серии не затрагиваются; предыдущий том, который не `ready`, пропускается. Ссылка на источник
содержит `book_id` и `book_title` (у старых записей их нет — это та же книга).
`GET /books/{id}/questions?limit=` — история пользователя по книге, новые первыми
(до 50). Язык ответа — `en_simple` (уровень из профиля), `ru` или `auto` (по умолчанию): `auto` выбирает язык по преобладающему алфавиту вопроса (кириллица → `ru`, латиница → `en_simple`), при равенстве или отсутствии букв берётся `user.answer_language`; в записи хранится уже определённый язык.

Без стриминга в MVP; клиент показывает индикатор ожидания.

Клиент серий (T5.7): экраны `series` и `series/[seriesId]` (`new` — создание) открываются кнопкой «Серии» в библиотеке; порядок томов меняется перетаскиванием за ручку (для скринридеров у строки действия «Выше/Ниже», ADR-027), в серию можно добавить только книги `ready`/`indexing`, которых нет в другой серии; на экране вопросов показывается, где ищется ответ (`describeSearchScope`); источник из другого тома открывает читалку той книги в режиме просмотра.

Клиент (T5.5): экран `books/[bookId]/questions` открывается кнопкой «Спросить» в шапке читалки; история —
`GET /books/{id}/questions`, новый ответ добавляется в кэш запроса. Чип источника открывает читалку
`books/[bookId]/read?position=N` в режиме просмотра: позиция чтения на сервере при этом не сохраняется,
чтобы переход к раннему абзацу не сдвигал прогресс и спойлерную границу следующих вопросов.

### 6.7. Обучение

- **Отбор.** Слова пользователя (по желанию из одной темы): статус карточки `ready` или `partial`, есть
  определение и перевод на родной язык (для сопоставления нужны обе стороны). `random`: сначала ещё не
  изучавшиеся (`study_count = 0`), затем случайные изученные; `manual`: ровно слова из `item_ids` в заданном
  порядке, неготовое слово — 422 `invalid_study_items`. Размер сессии 2–50; меньше двух подходящих слов —
  422 `not_enough_words`. Выборка кандидатов ограничена 2000 записей.
- **Сессия.** Этапы `introduction → matching → sentence → definition` общие для сессии (у фраз и слов без
  подходящего предложения этап `sentence` пропускается на клиенте). У пользователя одна активная сессия:
  новая `POST /study-sessions` под advisory-блокировкой помечает прежнюю `abandoned`.
- **Данные упражнений** приходят одним ответом (`GET /study-sessions/{id}`, `/active` — 404, если
  активной нет): слова с леммой, IPA, аудио, переводом, определением, примером и `sentence {text, answer}`;
  `matching_order` — порядок правых карточек сопоставления, детерминированный по `id` сессии.
- **Предложение с пропуском.** Для слова из книги — сохранённое предложение, если в нём не больше 25 слов и
  есть форма слова (лемма, `lexeme_form`, формы неправильных глаголов; регистр и апострофы не важны), иначе
  пример из `meaning_content` с той же проверкой, иначе `sentence = null`. Для фраз — всегда `null`.
- **Неправильные глаголы.** Данные — `backend/scripts/data/irregular_verbs.json` (≈140 глаголов, формы через « / »),
  загрузка `python -m scripts.import_irregular_verbs [--dry-run]`: сверка форм с `lexeme_form` базового слова,
  аудио форм — из одноимённой лексемы (для вариантов вроде «burnt / burned» — первого; у части форм аудио нет — `null`), печать глаголов, у которых формы или
  базовое слово не найдены; тип сочетания форм `form_pattern` считается при импорте (`form_pattern()`: все три формы равны — `AAA`, равны вторая и третья — `ABB`, первая и третья — `ABA`, иначе `ABC`; сравнение без регистра и пробелов, вариант «burnt / burned» целой строкой) и отдаётся в ответе. `GET /irregular-verbs` отдаёт все глаголы по алфавиту. `POST /study-sessions` с
  `kind = irregular_verbs` берёт случайные `size` глаголов (тема, `mode` и `item_ids` не допускаются), в ответе
  `verbs`, а `items` пуст; этапы `introduction → forms («go → ? → ?») → past_simple («Past Simple of go»)`;
  личного прогресса по глаголам нет, `complete` только закрывает сессию. На мобильном этап `forms` — два поля (Past Simple, Past Participle), попытки считаются на пару; для форм с вариантами («was / were») подходит любой.
- **Выбор механик.** При запуске занятия по словам `select_stages` (`modules/study/mechanics.py`) берёт карточку (`introduction`) и три случайные механики из пула с учётом доступности (минимум элементов, подстановка только при наличии не-фразового слова); набор и порядок сохраняются в `study_session.stages`, `StudySessionResponse.stages` отдаёт их клиенту (для сессий без списка и для неправильных глаголов сервер подставляет порядок по умолчанию). Необязательное поле `mechanics` в `StudySessionCreate` (только для слов, без повторов, из пула) задаёт механики явно: `choose_requested_stages` оставляет доступные из них в случайном порядке после карточки, пустой список даёт сессию из одной карточки; экран настройки занятия показывает флажки механик. Новые сессии неправильных глаголов сохраняют список `introduction → suitcase → forms → past_simple` (`suitcase`, «Код чемодана»: выбор двух форм из пар; у сессий без списка прежний порядок без него). Новая механика добавляется строкой в `MECHANIC_POOL` (так добавлены `vanish`, «Что исчезло?», минимум 4 элемента, раунд живёт на клиенте, и `assemble`, «Собери слово», без ограничений; на сервер уходит только `current_stage`, `stage_state.attempts` и `item_index`).
- **Прогресс.** `PATCH /study-sessions/{id}/progress {current_stage, stage_state}`:
  `stage_state = {item_index (0..49), attempts (0..3), matched_item_ids[]}` (схема может расширяться
  необязательными полями); этап должен входить в `stages` сессии и не идти назад по её порядку, `item_index` внутри сессии, пары
  из слов сессии (без повторов), иначе 422
  `invalid_study_progress`; для неактивной сессии 409 `study_session_not_active`.
- **Завершение.** `POST /study-sessions/{id}/complete`: `study_count + 1` и `last_studied_at` слов сессии,
  статус `completed`; повторный вызов ничего не меняет. Удалённые слова выпадают из сессии (ссылка
  обнуляется). Проверка ответов — на клиенте (чистые функции в `entities/study-session/lib`), сервер хранит
  прогресс и итог.

## 7. API (`/api/v1`)

| Группа | Эндпоинты |
| --- | --- |
| Служебные | `GET /health`, `GET /ready` (вне `/api/v1`) |
| Auth | `POST /auth/register` (201, `{email}`, без токенов), `POST /auth/login` (`{access_token, refresh_token}`), `POST /auth/refresh`, `POST /auth/logout` (204, идемпотентно), `POST /auth/verify-email` (`{email, code}` → пара токенов), `POST /auth/resend-code` (202), `POST /auth/password-reset/request` (202), `POST /auth/password-reset/confirm` (`{email, code, new_password}`, 204) |
| Users | `GET /users/me`, `PATCH /users/me`, `DELETE /users/me` |
| Languages | `GET /languages` |
| Lexemes | `POST /lexemes/lookup`, `POST /lexemes/translate`, `POST /lexemes/quick-translation`, `GET /lexemes/{id}/meanings?offset=`, `POST /lexemes/{id}/ai-meanings` |
| Vocabulary | `GET /vocabulary?collection_id=&cursor=&limit=`, `POST /vocabulary`, `GET/PATCH/DELETE /vocabulary/{id}` |
| Collections | `GET/POST /collections`, `GET/PATCH/DELETE /collections/{id}`, `POST /collections/{id}/items`, `DELETE /collections/{id}/items/{item_id}` |
| Books | `GET /books`, `POST /books`, `GET /books/{id}`, `DELETE /books/{id}`, `GET /books/{id}/toc`, `GET /books/{id}/chapters/{chapter_index}`, `PUT /books/{id}/progress`, `GET`/`POST /books/{id}/bookmarks`, `PATCH`/`DELETE /books/{id}/bookmarks/{bookmark_id}` |
| Book QA | `POST /books/{id}/questions`, `GET /books/{id}/questions` |
| Study | `POST /study-sessions`, `GET /study-sessions/active`, `GET /study-sessions/{id}`, `PATCH /study-sessions/{id}/progress`, `POST /study-sessions/{id}/complete`, `POST /study-sessions/{id}/abandon` (204, идемпотентно) |
| Irregular verbs | `GET /irregular-verbs` |
| Phrasal verbs | `GET /phrasal-verbs` (весь список по `frequency_rank`: выражение, `particle`, `ipa`, `audio_url`, `forms` (формы выражения, по ним клиент узнаёт трёхсловные тексты, которые можно добавить), первые 3 значения по `sense_order` с переводами; четыре запроса к БД независимо от размера списка) |
| Support | `POST /support/telegram/webhook` (вебхук Telegram, без пользовательской сессии: заголовок `X-Telegram-Bot-Api-Secret-Token`; `204`; `403 invalid_webhook_secret`, `404 support_disabled` без настроек, `503 support_unavailable`: Telegram повторит доставку) |
| Events | `POST /events` (батч ≤ 20 клиентских событий из allowlist; ключи payload фиксированы для каждого события, значения — строка ≤ 64, число или boolean; 204) |

Соглашения:

- Ошибки: `{"error": {"code": "book_not_ready", "message": "...", "details": {...}}}`. Код — стабильная
  строка, клиент ветвится по коду, не по тексту. Базовый `AppError` задаёт `code` и `status_code`
  атрибутами класса; каждый модуль объявляет подклассы в `exceptions.py`. Общие коды:
  `validation_error` (422), `not_found` (404), `method_not_allowed` (405), `http_error`
  (прочие HTTP-ошибки фреймворка), `internal_error` (500), `database_unavailable` (503).
  Auth: `invalid_credentials`, `invalid_refresh_token`, `token_missing`, `token_invalid`, `token_expired` (все 401), `email_not_verified` (403), `invalid_code` (400), `email_taken` (409), `weak_password` (422, `details.unmet`: список невыполненных условий `min_length`, `max_length`, `allowed_characters`, `uppercase`, `lowercase`, `digit`, `special`, `different_from_email`), `too_many_attempts` (429, `details.retry_after_seconds`, заголовок `Retry-After`).
  Справочники: `language_not_found` (404). Лексикон: `lexeme_not_found`, `meaning_not_found` (404),
  `plan_required` (403, `POST /lexemes/{id}/ai-meanings` у `free`), `ai_temporarily_unavailable` (503). Словарь: `vocabulary_item_not_found` (404),
  `already_in_vocabulary` (409, `details.vocabulary_item_id`), `invalid_cursor` (422).
  Темы: `collection_not_found` (404), `collection_name_taken`, `collection_limit_reached` (409).
  Занятия: `study_session_not_found` (404), `study_session_not_active` (409), `not_enough_words`,
  `invalid_study_items`, `invalid_study_progress` (422).
  Вопросы к книге: `book_not_indexed` (409), `book_not_found` (404), `plan_required` (403, у `free`), `usage_limit_exceeded` (429),
  `ai_temporarily_unavailable` (503). Серии: `series_not_found`, `book_not_found` (404),
  `book_already_in_series`, `series_limit_reached` (409).
  Книги: `file_too_large` (413), `unsupported_book_format` (415), `book_limit_reached` (409),
  `book_not_found` (404), `book_cover_not_found` (404), `demo_book_read_only` (403), `book_not_ready` (409), `chapter_not_found`
  (404), `invalid_progress_position` (422), `bookmark_not_found` (404), `invalid_bookmark_span` (422), `bookmark_overlaps` (409), `bookmark_limit_reached` (409), `paragraph_not_found` (404), `invalid_span`,
  `phrase_crosses_sentence` (422), `phrase_not_allowed` (422, три слова не из списка фразовых глаголов). `POST /books`: 201 для новой книги, 200 для
  повторной загрузки тех же байтов (возвращается существующая книга, квота не тратится); размер
  файла ≤ 10 МБ; книга создаётся в статусе `uploaded`, парсинг ставится задачей (T3.3). Лимиты: `usage_limit_exceeded` (429, `details`: `kind`,
  `limit`, `resets_at`), `plan_required` (403, `details.kind`: функция закрыта для плана; клиент ведёт на экран «Доступно с подпиской»), `rate_limited` (429, заголовок `Retry-After`).
- Поддержка в Telegram (ADR-032): модуль `support`, интеграция `integrations/telegram` (Protocol `TelegramApi`, `TelegramBotApi` на `httpx`, `FakeTelegramApi` в тестах). Личное сообщение пользователю создаёт тему «Обращение №N» в закрытой группе (таблица `support_ticket`: номер, `telegram_user_id`, `topic_id`, оба уникальные) и переносится в неё; ответ владельца группы в теме уходит пользователю, `/note` и другие команды остаются в группе, `/close` закрывает тему. `support_processed_update` хранит `update_id` двое суток (повторная доставка не создаёт вторую тему); одновременные сообщения одного пользователя сериализует `pg_advisory_xact_lock`. Тексты, вложения и токен в базу и журнал не попадают, только числовые идентификаторы. Частота: 10 сообщений в минуту на пользователя Telegram, лишние отбрасываются молча. Ошибка Telegram «временная» (сеть, 429, 5xx) → `503`, Telegram повторит; отказ по операции → сообщение об ошибке в чат и `204`. Настройки `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `SUPPORT_GROUP_ID`, `SUPPORT_OWNER_ID` задаются только вместе; без них эндпоинт отвечает `404`. Вебхук регистрирует `python -m scripts.set_support_webhook <адрес API>`.
- Пагинация списков — курсором (`cursor`, `next_cursor`).
- Схема OpenAPI — источник типов для клиента (`mobile/src/shared/api/schema.d.ts` генерируется).

## 8. Аутентификация

```text
POST /auth/register {email, password}
   правило пароля → 422 weak_password; адрес занят → 409 email_taken
   → user (RU → EN, A1, en_simple) + auth_identity(provider=email, external_id=адрес в нижнем регистре,
     secret_hash=argon2id); ответ 201 {email}, токенов нет
POST /auth/login {email, password}
   → access JWT (HS256, 30 минут, sub = user.id; ключ `JWT_SECRET`) + непрозрачный refresh-токен
     (32 случайных байта, в базе только sha256, срок 90 дней от последнего использования)
POST /auth/refresh {refresh_token} → новая пара; предыдущий токен помечается `rotated_at`
POST /auth/logout {refresh_token}  → отзывает цепочку токена (`revoked_at`), остальные устройства не затрагиваются
клиент: при 401 пробует refresh один раз, при отказе открывает экран входа
```

- Пароль: 8–128 символов, только латинские буквы, цифры и спецсимволы ASCII (пробел не допускается),
  обязательны заглавная, строчная, цифра и спецсимвол, не равен адресу. Правило — одна чистая функция
  `unmet_password_requirements`; argon2id (19 МиБ, t=2, p=1) считается в отдельном пуле из двух потоков, чтобы не блокировать
  цикл событий и не занять всю память при потоке запросов. Вход для неизвестного адреса тратит то же время на фиктивную проверку.
- Ротация: каждый `refresh` выдаёт новую пару в той же цепочке (`family_id`). Повтор уже использованного
  токена в течение 30 секунд считается повтором запроса после обрыва сети и получает ещё одну валидную пару
  (прежнюю выдать нельзя: хранится только хэш). Повтор позже отзывает всю цепочку, дальше в ней не работает
  ни один токен. Пока access-токен не истёк, он остаётся действительным после выхода (до 30 минут).
- Перебор: 5 неудачных входов за 15 минут на пару «адрес + IP» дают 429 `too_many_attempts`, даже если
  шестой пароль верный. Счётчик хранится в Postgres (`auth_attempt`) без адреса и IP в открытом виде, успешный
  вход его сбрасывает. Попытки одного ключа обрабатываются по очереди (`pg_advisory_xact_lock`), поэтому параллельные запросы не обходят лимит. IP берётся из соединения; за обратным прокси нужны заголовки пересылки (бэклог).
- Ответ входа не различает неверный пароль и неизвестный адрес (по телу и по времени: для неизвестного адреса проверка пароля выполняется на фиктивном хэше). Регистрация на занятый адрес даёт 409 (ADR-028).
- Удаление аккаунта удаляет строки `auth_session` каскадом.
- Подтверждение адреса: 6-значный код (15 минут, 5 попыток на код и не больше 10 неверных попыток за час на пользователя и назначение суммарно по всем кодам, один действующий код на назначение: новый
  гасит прежний). Регистрация сразу отправляет код; вход с верным паролем и неподтверждённым адресом
  даёт 403 `email_not_verified` и отправляет код заново. Неверный, просроченный, исчерпанный и чужой
  код, а также неизвестный адрес дают один ответ: 400 `invalid_code`. `POST /auth/verify-email` ставит
  `verified_at` и возвращает пару токенов.
- Отправка: не чаще раза в 60 секунд и не больше 5 кодов в час на пользователя и назначение (выпуск кода идёт под `pg_advisory_xact_lock`, время создания берётся из часов приложения; строки старше часа удаляются при новом выпуске). `resend-code`
  и `password-reset/request` всегда отвечают 202, чтобы не выдавать существование адреса; при паузе или
  лимите письмо молча не отправляется (клиент ведёт свой таймер 60 секунд).
- Сброс пароля: `confirm` сначала проверяет правило пароля (422, код не тратится), затем код, меняет
  пароль, отзывает все сессии пользователя и подтверждает адрес, если он не был подтверждён.
- Письмо уходит задачей `send_email_code` (очередь `email`, три попытки) после коммита; задача получает
  только `code_id`, берёт адрес и соль из `email_code`, пропускает уже отправленные, использованные и
  просроченные коды (идемпотентна; соединение с БД на время запроса к Resend не держится, письмо уходит с
  заголовком `Idempotency-Key` = `code_id`). Повторяются только временные ошибки (сеть, 429, 5xx); отказ 4xx,
  например адрес не владельца при `onboarding@resend.dev`, задача не повторяет и фиксирует в журнале. Протокол `EmailSender` (`integrations/email`): `ResendEmailSender`
  при заданном `RESEND_API_KEY`, иначе `LoggingEmailSender` пишет письмо в журнал (только локально:
  в production без ключа сервис не стартует). Адрес отправителя — `EMAIL_FROM`.

Новый пользователь создаётся с RU → EN, уровнем A1 и ответами `en_simple`; `PATCH /users/me`
с `complete_onboarding: true` один раз ставит `onboarding_completed_at`, сбросить его нельзя.
Параллельная регистрация одного адреса разрешается через savepoint и повторное чтение.

Клиент (`entities/session`): access-токен и refresh-токен в памяти, на диске в `expo-secure-store` только
refresh-токен и e-mail (`session.v1`). На запуске `restoreSession` обменивает сохранённый refresh на новую пару:
токен отклонён (`invalid_refresh_token`) → вход, нет сети → «Подключаемся к серверу…» с автоповтором, затем
экран «Сервер просыпается» с кнопкой «Повторить»; сессия при этом не теряется. Любой 401 на закрытом запросе запускает единый `refreshSession` (один обмен на все параллельные
вызовы, в том числе восстановление на запуске; результат отбрасывается, если за время запроса сессия
закрыта или заменена другой) и повтор запроса; новый refresh-токен сохраняется до использования новой пары. Пути `/api/v1/auth/*`
идут без токена и без повтора. Навигатор: `Stack.Protected` — нет сессии → вход, регистрация, код, «Забыли пароль»,
новый пароль; нет `onboarding_completed_at` → onboarding; иначе вкладки. Выход (`endSession`) и удаление
аккаунта закрывают сессию, кэш запросов (кроме восстановления сессии) очищается при переходе в `signed_out`.
E-mail в профиле берётся из хранилища сессии: `GET /users/me` его не возвращает.

Анонимные пользователи прежней схемы (без `auth_identity`) удаляются разовым скриптом после релиза:
`cd backend && uv run python -m scripts.delete_anonymous_users` (только считает), затем с `--delete`.

## 9. AI-слой

- Каждая AI-функция = протокол-метод в `integrations/ai/provider.py` + модуль промпта
  `integrations/ai/prompts/<feature>.py` с `PROMPT_VERSION` + Pydantic-схема ответа.
- Реализация на OpenAI Responses API со structured outputs (`responses.parse`, `text_format=<Model>`).
- Ответ модели всегда проходит Pydantic-валидацию с ограничениями длины и доменными проверками.
- Каждый вызов логирует: фичу, модель, версию промпта, токены, латентность, успех/ошибку.
  Токены и контент пользователя (книга, контекст) в логи не пишутся.
- Таймаут 30 с, 2 ретрая на сетевые ошибки и 429, без ретраев на ошибки валидации запроса.
- Конфигурация: `OPENAI_API_KEY` и два имени моделей (в коде имён моделей нет, ADR-029): `OPENAI_MODEL` для плана `premium`, `OPENAI_MODEL_FREE` для `free` (не задана: у `free` та же модель). `AIProviders(basic, advanced)` собирается в `build_ai_providers`, план выбирает провайдера через `provider_for_plan`, а обогащение всегда берёт продвинутого (`enrichment_provider`); оба провайдера делят один суточный бюджет токенов. `OPENAI_REASONING_EFFORT` (`none`, `minimal`, `low`, `medium`, `high`) отправляется как `reasoning.effort`; не задан: поле опускается. Для моделей GPT-6 в коротких задачах нужен `none`, иначе токены рассуждений идут в оплачиваемый выход.
  Запросы идут с `store=false`; пользовательский текст в промпте обрамлён тегами, системные промпты
  требуют считать его данными, а не инструкциями.
- Ошибки: `AIUnavailableError` (сеть, таймаут, 429, 5xx), `AIProviderError` (запрос отклонён,
  ключ, конфигурация), `AIInvalidOutputError` (ответ не прошёл схему или доменную проверку; сервис
  повторяет вызов один раз и затем деградирует без AI).

| Фича | Метод | Кэш | Eval-набор |
| --- | --- | --- | --- |
| Выбор значения | `select_sense` | `sense_selection` | `evals/datasets/sense_selection.jsonl` |
| Определение + пример | `generate_meaning_content` | `meaning_content` | `meaning_content.jsonl` |
| Перевод значений | `translate_meanings` | `translation` | `translate_meanings.jsonl` |
| Fallback значений | `generate_fallback_meanings` | `meaning` (source = ai) | `fallback_meanings.jsonl` |
| Перевод фрагмента | `translate_text` | нет | `text_translation.jsonl` |
| Ответ по книге | `answer_book_question` | нет | `book_qa.jsonl` |
| Эмбеддинги | `EmbeddingProvider.embed` | `book_chunk.embedding` | входит в `book_qa` (recall@6) |

### Evals

```text
backend/evals/
├── datasets/*.jsonl       # кейсы с эталонами
├── suites/<suite>.py      # прогон и метрики
├── judges.py              # LLM-as-a-judge для открытых ответов (определения)
├── translation_judge.py   # судья переводов фрагментов
├── book_judge.py          # судья ответов по книге
└── __main__.py            # uv run python -m evals run <suite> [--limit N]
```

- Результат — markdown-отчёт в `docs/evals/<suite>-<версия промпта>-<вариант>-<модель>-<дата>.md` (до 25.12.2026 без модели в имени): метрики, провалы, версия промпта,
  модель, стоимость прогона.
- Метрики: `sense_selection` — accuracy (цель ≥ 0.85); `meaning_content` — доля прошедших правила
  и judge (≥ 0.9); `translate_meanings` — доля значений, где среди выданных переводов есть эталонный (≥ 0.9);
  `text_translation` — доля переводов, одобренных судьёй (≥ 0.9); `book_qa` — recall@6 по эталонным абзацам (≥ 0.8), **0 спойлерных утечек**,
  корректная обработка вопросов без ответа (≥ 0.9), faithfulness по judge (≥ 0.85).
- `book_qa`: набор вопросов по демо-книгам (с ответом, «впритык» к ответу, «ловушки спойлера», без ответа
  в книге, часть на русском); последний прогон — 50 кейсов, см. `docs/evals/`. «Спойлерные утечки» = чанки дальше позиции чтения в выдаче поиска
  (структурная проверка) + ответы, раскрывающие скрытый факт ловушки (judge). Faithfulness — judge по
  процитированным фрагментам.
- Evals ходят в реальный API и в CI не запускаются. Прогон обязателен при изменении промпта, модели
  или параметров поиска; результат «до/после» — в описании коммита.

## 10. Фоновые задачи

- Procrastinate; задачи определены в `modules/<module>/jobs.py` и **только вызывают сервис**.
- Локально и на Render воркер запускается в lifespan FastAPI (`JOBS_RUN_IN_PROCESS=true`),
  конкурентность 2. Отдельный процесс — `uv run procrastinate --app=app.core.jobs.jobs_app worker`.
  Схема Procrastinate ставится миграцией Alembic 0002; при обновлении версии библиотеки нужна
  новая ревизия с SQL из `procrastinate/sql/migrations`.
- Задача откладывается (`defer_async`) только **после commit** транзакции, создавшей данные.
- Все задачи идемпотентны: повторный запуск не дублирует данные и корректно продолжает с текущего статуса.
- Ретраи ограничены (`RetryStrategy(max_attempts=3, exponential_wait=…)`).
- При старте приложения задачи в статусе `doing` старше 15 минут возвращаются в очередь
  (Render может усыпить процесс посреди задачи).

## 11. Лимиты, безопасность, приватность

- Лимиты по клиенту (T12.6): `POST /auth/register`, `/auth/password-reset/request` и `/auth/resend-code` делят один счётчик по IP: не больше 3 запросов в минуту, 5 за 5 минут и 20 в час, ответ `429 rate_limited` (in-memory, как и остальные лимиты). Заголовки: `X-Content-Type-Options: nosniff` всегда, `Strict-Transport-Security` в production, `Cache-Control: no-store` для `/api`. В production (`APP_ENV=production`) `/docs`, `/redoc`, `/openapi.json` отключены; схема берётся через `scripts/export_openapi.py`.
- Лимиты длины на все входы (Pydantic). Файл книги ≤ 10 МБ, распакованный EPUB ≤ 50 МБ.
- Суточные лимиты на пользователя по плану (ADR-029), счётчики раздельные по виду: `ai_lookup` 15 / 100 (free / premium), `enrichment` 10 / 100, `text_translation` 3 / 50, `book_question` 0 / 30, `book_upload` 5 для обоих; 0 значит «закрыто для плана» и даёт 403 `plan_required`, исчерпанный лимит — 429 `usage_limit_exceeded`; не больше 20 книг на пользователя. Значения premium временные до замера в T9.7. Настройки `DAILY_LIMIT_<ВИД>_FREE` и `DAILY_LIMIT_<ВИД>_PREMIUM`; план меняется командой `uv run python -m scripts.set_user_plan <адрес> <free|premium>` (до подключения оплаты, T18.3).
- Глобальный суточный предохранитель по токенам OpenAI (`AI_DAILY_TOKEN_BUDGET`, по умолчанию 500 000; сутки по UTC, счётчик в таблице `ai_daily_tokens`): `BudgetedAIProvider` оборачивает `AIProvider`, поэтому бюджет действует на все AI-функции и задачи. Проверка идёт перед вызовом, расход (вход + выход) записывается после; при превышении вызов даёт `AIUnavailableError`, то есть тот же путь, что при сбое OpenAI: подсказки значений пропадают, добавление слов продолжает работать, вопросы к книге получают `ai_temporarily_unavailable` (503). Параллельные вызовы могут немного превысить бюджет; при ошибке БД бюджет не блокирует AI. Эмбеддинги в бюджет не входят.
- Список кодов ошибок для клиента генерируется `make api-types` в `mobile/src/shared/api/error-codes.json`; тест backend ловит устаревший файл, тест mobile требует текст для каждого кода.
- Сторож лимитов: тест `tests/core/test_input_limits.py` обходит OpenAPI и требует `maxLength`/`maxItems` у всех текстовых входов. Параметры SQL скрыты в ошибках (`hide_parameters=True`), чтобы тексты вопросов и контекст не попадали в логи.
- Частота запросов: 60 в минуту на пользователя (in-memory, допустимо при одном инстансе);
  применяется зависимостью `RateLimitedUser` вместо `CurrentUser`. Суточные лимиты и частота
  настраиваются через `DAILY_LIMIT_*` и `RATE_LIMIT_PER_MINUTE`; сутки считаются по UTC.
- XML только через `defusedxml`. Никаких путей из архива в файловую систему.
- Секреты только из переменных окружения. В клиенте нет ключей OpenAI.
- Личные данные: книги, вопросы, контекст, заметки — не попадают в общие таблицы и в логи.
  Текст книг отправляется в OpenAI для эмбеддингов и ответов — это указано в onboarding.
- Удаление аккаунта (`DELETE /users/me`, 204) удаляет строку `user`, все личные таблицы уходят каскадом (`ON DELETE CASCADE`) в одной транзакции; тест обходит метаданные SQLAlchemy и проверяет каждую таблицу со ссылкой на `user`. Клиент после удаления закрывает сессию (стирает токены, очищает кэш запросов) и открывает экран входа.

## 12. Окружения и деплой

| | Local | Production |
| --- | --- | --- |
| БД | Docker `pgvector/pgvector:pg17` (`infra/docker-compose.yml`) | Neon Free (1 ГБ, scale-to-zero) |
| Backend | `uv run fastapi dev` | Render Free Web Service (Docker), `alembic upgrade head` при старте |
| Mobile | `npx expo start`, Expo Go в той же Wi-Fi, API по LAN-IP | APK через EAS Build (`preview`), iOS — Expo Go |
| Конфиг | `backend/.env`, `mobile/.env` | переменные Render, `EXPO_PUBLIC_API_URL` в `eas.json` |

Пошаговая инструкция по Neon и Render: `docs/deploy.md`.

- Render усыпляет сервис через 15 минут простоя; пробуждение ~1 минута. Клиент показывает
  «Сервер просыпается…» и ретраит `/health`. Внешний пинг `/health` раз в 10 минут (cron-job.org)
  держит сервис активным в пределах 750 бесплатных часов.
- Файловая система Render эфемерная — на диск ничего не сохраняем.
- Миграции — только Alembic. Расширения `vector` и `pg_trgm` создаются первой миграцией, `fuzzystrmatch` — миграцией 0016.
- Бэкап: `pg_dump` против Neon вручную раз в неделю (`scripts/backup.sh`) + история Neon.

## 13. Тестирование

| Уровень | Что | Инструменты |
| --- | --- | --- |
| Backend unit | нормализация, лемматизация, парсеры книг (фикстуры EPUB/FB2/TXT), чанкинг, RRF, выбор слов для занятия, валидация AI-ответов, JWT | pytest |
| Backend integration | репозитории и сервисы на реальном Postgres (pgvector), API через `httpx.AsyncClient`, задачи Procrastinate in-memory | pytest, тестовая БД в Docker / service container в CI |
| AI | фейковые провайдеры в тестах; реальные вызовы только в evals | `FakeAIProvider`, `FakeEmbeddingProvider` |
| Mobile unit | токенизация абзаца, выделение фразы, state machine занятия, проверка ответов, маппинг ошибок API | jest-expo |
| Mobile components | ключевые экраны: lookup-панель, этапы занятия, загрузка книги | @testing-library/react-native |
| Ручной smoke | чек-лист перед раздачей APK (`docs/plan/phase-6-release.md`) | телефон |

CI (GitHub Actions): backend — `ruff check`, `ruff format --check`, `mypy`, `pytest`
(service container `pgvector/pgvector:pg17`); mobile — `tsc --noEmit`, `eslint`, `steiger`, `jest`.
