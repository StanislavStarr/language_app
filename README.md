# Riletta

> Прежнее рабочее название — English Reader & Vocabulary ([ADR-034](docs/DECISIONS.md)).

Мобильное приложение (Expo / React Native + FastAPI) для изучения английской лексики по своим книгам:
читаешь EPUB/FB2/TXT, нажимаешь на слово или выделяешь фразу — видишь значение **в контексте
предложения**, сохраняешь в словарь одним тапом, проходишь занятия и задаёшь вопросы по книге
(RAG без спойлеров дальше места, где остановился).

> Читаешь своё → сохраняешь слово в один тап → приложение само готовит материал и занятия.

<!-- Сюда: скриншоты или GIF (читалка с выделением, окно значений, «Спроси книгу», занятие). Положить в docs/media/. -->

## Что умеет

- **Читалка** своих книг (EPUB, FB2, TXT до 10 МБ) и демо-книг: размер шрифта, тема, оглавление, сохранение позиции.
- **Слово и фраза из книги**: значение выбирается по предложению (AI выбирает подходящее значение из словаря
  и показывает перевод в контексте); если слова или фразы нет в словаре, значения подготавливает AI.
- **Личный словарь и темы**: карточка слова с произношением, примерами и заметкой; удаление с кнопкой «Отменить».
- **«Спроси книгу»**: вопрос на русском или английском → ответ со ссылками на абзацы; поиск ограничен
  прочитанной частью, поэтому спойлеров нет.
- **Занятия**: введение, сопоставление, предложения, определения; отдельный режим неправильных глаголов.
- **Опечатки**: подсказка «Возможно, вы имели в виду…» по триграммному сходству.

## Архитектура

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

- **Модульный монолит**: один сервис, одна база. PostgreSQL — единственное хранилище: данные, лексикон
  (55 тысяч лексем из Wiktionary), векторы, полнотекстовый поиск, очередь задач, лимиты. Redis и микросервисов нет.
- **Backend**: Python 3.13, FastAPI, SQLAlchemy 2 async, Alembic, Procrastinate, spaCy, OpenAI SDK;
  слои router → service → repository, зависимости от внешних систем только через Protocol.
- **Mobile**: Expo (совместим с Expo Go), TypeScript strict, Expo Router, Feature-Sliced Design
  (линтер `steiger`), TanStack Query, Zustand, типы API генерируются из OpenAPI.
- Подробнее: [ARCHITECTURE.md](docs/ARCHITECTURE.md), решения — [DECISIONS.md](docs/DECISIONS.md) (21 ADR).

## Качество AI: evals

AI-функции проверяются наборами с эталонами (`backend/evals`, реальные вызовы API, отчёты в [docs/evals](docs/evals)).
Модель — `gpt-4o-mini`.

| Набор | Метрика | Результат | Цель |
| --- | --- | --- | --- |
| `sense_selection` (100 кейсов, промпт v4) | accuracy | 0.890 | 0.85 |
| `book_qa` (50 кейсов, промпт v2) | recall@6 | 0.893 | 0.80 |
| `book_qa` | спойлерные утечки | 0 | 0 |
| `book_qa` | корректное «ответа нет» | 1.000 | 0.90 |
| `book_qa` | faithfulness (judge) | 1.000 | 0.85 |
| `meaning_content` (60 кейсов, промпт v1) | правила + judge | 0.833 | 0.90 (ниже цели) |

Честные оговорки: judge — та же модель, что генерирует (возможен перекос); `meaning_content` ещё ниже цели,
часть провалов — ошибки формата вывода (`AIInvalidOutputError`). Промпт запасных значений для фраз
(`fallback_meanings-v2`) пока без eval-набора — в [бэклоге](docs/backlog.md).

## Тесты и качество кода

- Backend: 1038 тестов на реальном PostgreSQL (откат транзакции на каждый тест), `ruff`, `mypy --strict`;
  покрытие строк ~99% (`make backend-coverage` требует ≥ 80% для lexicon, books, book_qa, study).
- Mobile: 703 теста (Jest + Testing Library), `tsc`, ESLint, `steiger`.
- Защита от расходов и злоупотреблений: суточные лимиты на пользователя, глобальный суточный бюджет токенов,
  валидация всех входов и вывода LLM, логи без текста книг и пользовательских данных.

## Запуск локально

Нужны Docker, Python 3.13 с `uv`, Node 22.

```bash
cp backend/.env.example backend/.env   # заполнить OPENAI_API_KEY и др.
make up                                # Postgres с pgvector
make migrate                           # схема БД
make backend-dev                       # API на :8000, документация на /docs
make mobile-dev                        # Expo; QR открыть в Expo Go
make backend-check && make mobile-check
```

Лексикон и демо-книги загружаются отдельными скриптами — [DEVELOPMENT.md](docs/DEVELOPMENT.md).
Деплой (Render + Neon) — [deploy.md](docs/deploy.md); раздача тестировщикам (APK и Expo Go) — [testers.md](docs/testers.md).

## Как устроена работа с Claude Code

Проект разрабатывался с Claude Code по плану из задач ([docs/plan](docs/plan/README.md)); правила закреплены
в репозитории, а не в голове:

- `CLAUDE.md` (общий, `backend/`, `mobile/`) — стек, принципы (KISS, YAGNI, DRY, SOLID), запрет комментариев,
  чек-лист самопроверки, правила слоёв и FSD.
- `.claude/skills/` — повторяемые процессы: `run-task` (цикл задачи: контекст → план → реализация → проверки →
  ревью → закрытие), `backend-module`, `backend-migration`, `backend-testing`, `llm-feature`,
  `mobile-fsd-slice`, `mobile-api-sync`, `mobile-testing`.
- `.claude/agents/` — `code-reviewer` (ревью диффа по правилам проекта), `test-engineer`, `eval-analyst`
  (прогон и разбор evals).
- Документация — источник истины: если код расходится с документом, сначала меняется документ.

## Данные и лицензии

Лексические данные — [Wiktionary](https://www.wiktionary.org/) через [Wiktextract / kaikki.org](https://kaikki.org/),
лицензия CC BY-SA (атрибуция есть на экране «О приложении»). Демо-книги — общественное достояние (Project Gutenberg).

Код проекта открыт для просмотра, но не для копирования и использования: см. [LICENSE](LICENSE).
Сторонние материалы остаются под своими лицензиями.

## Документация

[Продукт](docs/PRODUCT.md) · [Архитектура](docs/ARCHITECTURE.md) · [Решения (ADR)](docs/DECISIONS.md) ·
[План](docs/plan/README.md) · [Разработка](docs/DEVELOPMENT.md) · [Деплой](docs/deploy.md) ·
[Тестировщикам](docs/testers.md) · [Сценарий демо](docs/demo-script.md) · [Бэклог](docs/backlog.md)
