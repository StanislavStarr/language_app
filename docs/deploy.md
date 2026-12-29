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
5. Расширения `vector` и `pg_trgm` создаёт первая миграция, `fuzzystrmatch` — миграция 0016; включать их в панели не нужно.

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

Если пакетный перевод частых значений (T9.11, `docs/DEVELOPMENT.md`) уже выполнен в локальной базе до
копирования, переводы приедут вместе с таблицей `translation`. Если Neon уже заполнена, а переводы
добавились позже, запустите тот же скрипт на ней (платный, около 0,4 USD; повторный запуск берёт только
значения без перевода; цены в команде проверьте по прайс-листу OpenAI):

```bash
cd backend && DATABASE_URL="$NEON_URL" OPENAI_API_KEY="$OPENAI_KEY" OPENAI_MODEL=gpt-6.1-terra \
  OPENAI_MODEL_FREE=gpt-6-luna OPENAI_REASONING_EFFORT=none \
  uv run python -m scripts.translate_frequent_meanings --price-input 0.10 --price-output 0.50; cd ..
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
   | `OPENAI_MODEL` | `gpt-6.1-terra`: модель плана `premium` и обогащение слов у обоих планов (`gpt-4o-mini` отключается 14.01.2027) |
   | `OPENAI_MODEL_FREE` | `gpt-6-luna`: модель плана `free`; не задана — у `free` та же модель, что у `premium`; обогащение слов у `free` в любом случае идёт на `OPENAI_MODEL` |
   | `OPENAI_REASONING_EFFORT` | `none`: обязательно вместе с моделями GPT-6, иначе токены рассуждений съедают лимит ответа и вызовы заканчиваются ошибкой; `gpt-4o-mini` поле `reasoning` отвергает (ADR-029) |
   | `RESEND_API_KEY` | ключ из resend.com → API Keys; в production без него сервис не стартует |
   | `LOG_EMAILS_INSTEAD_OF_SENDING` | необязательно: `true` — письма не отправляются, а пишутся в журнал Render вместе с адресом и кодом (для теста без своего домена; `RESEND_API_KEY` тогда не нужен). Коды читает и передаёт тестировщику владелец: Render → Logs, событие `email_logged_instead_of_sent`; код живёт 15 минут. Перед публичным релизом выключить: адреса и коды в журнале недопустимы |
   | `EMAIL_FROM` | `onboarding@resend.dev`: письма уходят только на адрес владельца аккаунта Resend; для других адресов нужен свой домен с SPF и DKIM (ADR-028) |
   | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `SUPPORT_GROUP_ID`, `SUPPORT_OWNER_ID` | необязательно, только все четыре вместе (бот поддержки, ADR-032, `docs/support-bot.md`): токен из @BotFather, случайная строка 16–256 символов `A-Za-z0-9_-` (`openssl rand -hex 24`), числовой id закрытой группы (с `-100…`) и id владельца группы |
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

- Обновление: `git push` в `master`, затем в Render **Manual Deploy → Deploy latest commit**: сервис создан по публичной ссылке без подключённого GitHub-аккаунта, поэтому автодеплоя нет. Миграции пройдут при старте. Чтобы включить автодеплой, подключите GitHub-приложение Render (New + → Web Service → Git Provider → Configure account) и привяжите репозиторий в Settings → Build & Deploy.
- Миграции выполняются при каждом старте контейнера без блокировки. Бесплатный план держит один экземпляр,
  но во время деплоя старый и новый экземпляры недолго работают вместе: схему меняйте в два шага
  (сначала добавить совместимое со старым кодом, потом удалять). Если миграция падает, контейнер не
  проходит проверку `/health`, и Render оставляет предыдущую версию работающей. Первый запрос после сна
  Neon может идти дольше обычного.
- Релиз фазы 9 (аккаунты по e-mail, T9.3–T9.6): деплоить backend только вместе с мобильной сборкой, которая входит по e-mail, иначе существующие сборки потеряют вход. Миграция 0021 удаляет старые входы по устройству. После деплоя удалите анонимных пользователей: `cd backend && DATABASE_URL="$NEON_URL" uv run python -m scripts.delete_anonymous_users` (только считает), затем с `--delete`. За прокси нужны заголовки пересылки IP: запускайте `fastapi run` с `--proxy-headers` и `--forwarded-allow-ips`, иначе у всех клиентов один IP, и любой, кто знает чужой адрес, может блокировать вход этого аккаунта на 15 минут пятью запросами.
- Откат кода: в Render → Events → Rollback к предыдущему деплою. Миграции вперёд откатываются
  вручную (`alembic downgrade -1` с вашего компьютера с `DATABASE_URL=NEON_URL`), только если
  новая версия добавила схему, несовместимую со старым кодом.

## 7. Приёмка

- [ ] `/health` и `/ready` отвечают `ok` на адресе Render.
- [ ] Приложение (T6.6) с `EXPO_PUBLIC_API_URL=https://…onrender.com` проходит онбординг и открывает демо-книгу.
- [ ] Холодный старт: через 20 минут простоя первый запрос приходит и приложение не падает.
- [ ] Размер БД меньше 700 МБ (запрос в шаге 2).

## 8. Сборка приложения (EAS)

Выполняет автор из каталога `mobile/`. Нужен бесплатный аккаунт на expo.dev.

Приложение привязано к существующему проекту `stan` организации `stanislavsinitsyns-team` на expo.dev:
в `mobile/app.config.ts` заданы `owner`, `slug` (совпадает со slug проекта на Expo) и константа
`EAS_PROJECT_ID`. Новый проект создавать (`eas init`) не нужно. Если создаёте проект заново, `eas init` сам
не записывает `projectId` в `app.config.ts`: впишите напечатанный UUID вручную и закоммитьте до сборки,
иначе `eas build` и `eas update` не знают, куда публиковать.

```bash
cd mobile
npx eas-cli@latest login     # вход в аккаунт Expo, который состоит в организации
npx eas-cli@latest whoami    # должна быть видна организация stanislavsinitsyns-team
```

```bash
npx eas-cli@latest build --platform android --profile preview    # APK для тестировщиков
EXPO_PUBLIC_API_URL=https://english-reader-api.onrender.com \
  npx eas-cli@latest update --branch preview --environment preview --message "Первая версия"   # обновление для iPhone / Expo Go и APK
```

Адрес API (`EXPO_PUBLIC_API_URL`) вшивается в JavaScript-бандл при сборке или публикации. `eas build`
берёт его из `eas.json`, а `eas update` блок `env` профиля не читает, поэтому адрес указывается
в командной строке (иначе возьмётся локальный из `mobile/.env`, и приложение у тестировщиков будет
искать сервер в вашей домашней сети).

Первая сборка профиля `preview` создаёт канал `preview`, он связан с веткой обновлений `preview`
по имени, поэтому `eas update --branch preview` попадает именно в эти APK.

Профили (`mobile/eas.json`):
- `preview`: APK (внутреннее распространение), адрес API `https://english-reader-api.onrender.com`;
- `production`: AAB для магазина, тот же адрес.

После сборки команда печатает ссылку на страницу сборки на expo.dev. Её отправляйте тестировщикам
Android (`docs/testers.md`). Для iPhone: expo.dev → организация проекта → Members → Invite.

Правки только JavaScript (экраны, логика) доставляются без новой сборки командой `eas update`
(с `EXPO_PUBLIC_API_URL`, как выше). Версия приложения (`version` в `app.config.ts`) определяет
совместимость обновлений с установленным APK: меняйте её только при нативных изменениях (новый пакет,
плагин). После смены версии старые APK перестают получать обновления, и тестировщикам нужен новый APK.

### Если сборка EAS падает на «Install dependencies»

Файл `mobile/.npmrc` (`legacy-peer-deps=true`) нужен: часть пакетов (`openapi-typescript`, `react-dom`)
заявляет более узкие peer-версии, чем мы используем, и строгая установка `npm ci` на сборочном сервере
падает с `ERESOLVE`. У автора такая же настройка есть в `~/.npmrc`, поэтому локально проблема не видна.
Не удаляйте этот файл.
