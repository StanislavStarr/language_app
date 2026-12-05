# Деплой backend: Neon + Render

Схема: телефон → Render (FastAPI в Docker) → Neon (PostgreSQL с pgvector). Решение: ADR-009.
Репозиторий публичный: `github.com/StanislavStarr/language_app`. Регион обоих сервисов — Сингапур.

Секреты (строка подключения Neon, ключ OpenAI, `JWT_SECRET`) вводятся только в панелях Neon и Render
и в вашем терминале. В репозиторий они не попадают.

## 0. Перед началом

- Всё закоммичено и отправлено на GitHub (Render собирает код из репозитория): `git push`.
- Docker Desktop запущен, локальная БД поднята (`make up`) и содержит лексикон: данные копируются из неё.
- Отдельный ключ OpenAI для продакшена: platform.openai.com → API keys → Create new secret key,
  назовите `english-reader-prod`, задайте лимит расходов в Settings → Limits. Ключ показывается один раз.

## 1. Neon: база данных

1. neon.com → войдите через GitHub → **Create project**.
2. Заполните:
   - **Project name:** `english-reader`.
   - **Postgres version:** 17.
   - **Cloud service provider:** AWS.
   - **Region:** Asia Pacific (Singapore) `aws-ap-southeast-1`.
3. После создания откройте **Dashboard → Connect** (кнопка Connect) и выберите:
   - Branch `main`, база `neondb`, роль по умолчанию.
   - **Выключите переключатель «Connection pooling».** Нужна прямая строка (хост без `-pooler`):
     фоновым задачам нужны `LISTEN/NOTIFY`, через пул они не работают.
4. Скопируйте строку вида `postgresql://user:password@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
   Дальше она называется `NEON_URL`. Никому её не отправляйте и не коммитьте.
5. Расширения `vector` и `pg_trgm` создаёт первая миграция сама, включать их в панели не нужно.

## 2. Создать схему и загрузить данные в Neon (с вашего компьютера)

Секреты не набирайте в командах: они остаются в истории терминала и в списке процессов. Один раз
запишите их в переменные текущего окна терминала (ввод скрыт) и дальше используйте переменные:

```bash
cd /путь/к/репозиторию
read -rs NEON_URL        # вставьте прямую строку Neon, Enter
read -rs OPENAI_KEY      # вставьте продовый ключ OpenAI, Enter
```

Скрипты копирования и бэкапа запускайте один раз на пустой схеме (повторный запуск упадёт на дубликатах
ключей). Они завершаются с ошибкой, если дамп или загрузка не прошли.

```bash
# 1) схема (миграции Alembic)
cd backend && DATABASE_URL="$NEON_URL" uv run alembic upgrade head; cd ..

# 2) лексикон и неправильные глаголы из локальной базы (~100 МБ, несколько минут)
TARGET_DATABASE_URL="$NEON_URL" ./scripts/copy-shared-data.sh

# 3) демо-книги (скачиваются с Project Gutenberg, индексируются OpenAI)
cd backend && DATABASE_URL="$NEON_URL" OPENAI_API_KEY="$OPENAI_KEY" uv run python -m scripts.seed_demo_books; cd ..
```

Проверка размера и данных (значения передаются через переменную окружения контейнера):

```bash
docker compose -f infra/docker-compose.yml exec -T -e NEON_URL postgres sh -c 'psql "$NEON_URL" -c "select (select count(*) from public.lexeme) lexemes, (select count(*) from public.book where owner_user_id is null) demo_books, pg_size_pretty(pg_database_size(current_database())) size"'
```

Ожидание: около 55 тысяч лексем, 4 демо-книги, размер меньше 700 МБ.

## 3. Render: сервис backend

1. render.com → войдите через GitHub → **New +** → **Web Service**.
2. Вкладка **Public Git Repository**, вставьте `https://github.com/StanislavStarr/language_app` → Connect.
3. Заполните:
   - **Name:** `english-reader-api` (адрес будет `https://english-reader-api.onrender.com`;
     если имя занято, Render добавит суффикс, запишите итоговый адрес).
   - **Region:** Singapore (Southeast Asia).
   - **Branch:** `master`.
   - **Root Directory:** `backend`.
   - **Runtime / Language:** Docker (Dockerfile path `./Dockerfile`).
     (Blueprint `infra/render.yaml` задаёт то же самое иначе: `dockerfilePath ./backend/Dockerfile` и `dockerContext ./backend`, результат одинаковый.)
   - **Instance Type:** Free.
4. **Environment Variables** (Add Environment Variable), по одной:

   | Ключ | Значение |
   | --- | --- |
   | `APP_ENV` | `production` |
   | `DATABASE_URL` | `NEON_URL` (можно с `postgresql://`, приложение само подставит драйвер) |
   | `JWT_SECRET` | случайная строка: `openssl rand -hex 32` в терминале |
   | `OPENAI_API_KEY` | продовый ключ из шага 0 |
   | `OPENAI_MODEL` | `gpt-4o-mini` |
   | `JOBS_WORKER_CONCURRENCY` | `1` |
   | `AI_DAILY_TOKEN_BUDGET` | `500000` |

   Остальные настройки (лимиты, `LOG_LEVEL`) имеют значения по умолчанию.
5. **Advanced → Health Check Path:** `/health`. Auto-Deploy: On Commit.
6. **Create Web Service**. Первая сборка занимает несколько минут: spaCy-модель скачивается с GitHub по ссылке из `uv.lock`, поэтому сборке нужен доступ к GitHub.
   Контейнер сам выполнит `alembic upgrade head` и запустит сервер.
7. Когда в логах появится `Uvicorn running`, проверьте в браузере или терминале:

```bash
curl https://english-reader-api.onrender.com/health   # {"status":"ok"}
curl https://english-reader-api.onrender.com/ready    # {"status":"ok"} — база доступна
```

Файл `infra/render.yaml` описывает тот же сервис как Blueprint (New + → Blueprint, путь к файлу
`infra/render.yaml`). Он нужен как документация и для повторного создания сервиса.

## 4. Холодный старт и пинг

Бесплатный сервис Render засыпает через 15 минут без запросов и просыпается около минуты.
Чтобы он не засыпал в часы тестирования:

1. cron-job.org → бесплатный аккаунт → **Create cronjob**.
2. URL: `https://english-reader-api.onrender.com/health`, расписание: каждые 10 минут.
3. **Важно для лимитов Neon.** Пока сервис Render работает, фоновый воркер держит соединение с базой,
   и вычислительный блок Neon не засыпает. Бесплатный лимит Neon — 100 CU-часов в месяц
   (проверьте актуальное значение в Neon → Billing): при круглосуточной работе блока 0,25 CU это
   около 180 часов, то есть лимит закончится примерно к 17-му числу и база остановится до конца месяца.
   Поэтому в cron-job.org задайте расписание только на часы тестирования (например, с 09:00 до 22:00:
   **Advanced → Schedule → Custom**, часы 9–21 по вашему часовому поясу). Ночью сервис Render уснёт,
   соединение закроется, Neon тоже уснёт.
4. После холодного старта первый запрос идёт дольше (до минуты): приложение показывает
   «Сервер просыпается…».

## 5. Бэкап

Раз в неделю или перед рискованными изменениями:

```bash
SOURCE_DATABASE_URL='NEON_URL' ./scripts/backup.sh
```

Файл `backups/backup-ГГГГММДД-ЧЧММСС.dump` (папка в `.gitignore`). Восстановление:
`pg_restore --clean --no-owner -d 'URL' файл.dump`. Кроме того, Neon хранит историю изменений
(Restore в консоли).

## 6. Обновление и откат

- Обновление: `git push` в `master`, Render пересоберёт и перезапустит сервис, миграции пройдут
  при старте.
- Миграции выполняются при каждом старте контейнера без блокировки. Бесплатный план держит один экземпляр,
  но во время деплоя старый и новый экземпляры недолго работают вместе: схему меняйте в два шага
  (сначала добавить совместимое со старым кодом, потом удалять). Если миграция падает, контейнер не
  проходит проверку `/health`, и Render оставляет предыдущую версию работающей. Первый запрос после сна
  Neon может идти дольше обычного.
- Откат кода: в Render → Events → Rollback к предыдущему деплою. Миграции вперёд откатываются
  вручную (`alembic downgrade -1` с вашего компьютера с `DATABASE_URL=NEON_URL`), только если
  новая версия добавила схему, несовместимую со старым кодом.

## 7. Приёмка

- [ ] `/health` и `/ready` отвечают `ok` на адресе Render.
- [ ] Приложение (T6.6) с `EXPO_PUBLIC_API_URL=https://…onrender.com` проходит онбординг и открывает демо-книгу.
- [ ] Холодный старт: через 20 минут простоя первый запрос приходит и приложение не падает.
- [ ] Размер БД меньше 700 МБ (запрос в шаге 2).
