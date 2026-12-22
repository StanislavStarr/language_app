# Экраны макета и их место в приложении

Файл Figma `qEaGuSkejfdkDqiGHvXMT1` (только чтение). Страницы: `0:1` (01–10), `13:101` (11–27, 38–70), `38:4586` (28–37).
Перед задачей читаем экран через `get_design_context` по узлу из таблицы и сверяем значения с `tokens.md`.
Состояния без отдельного номера: «Состояния / Поиск и соединение» `25:850`, «Слова и занятие» `25:864`, «Книги и удаление» `25:878`,
`Book/Processing` `94:1004`, `Book/Error` `94:1059`, правила серий `98:1243`, уведомления `31:814`.
Нет макета, собираем сами: B2 «Все слова», D1 выражения в занятии, D2 меню «Ещё», D4 ошибки занятия, действия на карточке
слова, переименование темы и выбор слов (см. `missing-screens.md`). Режим страниц (C8) и закладки идут отдельно.

| № | Узел | Экран | Модуль приложения | Задача |
| --- | --- | --- | --- | --- |
| 01 | `5:17` | Библиотека | pages/library | T7.6 |
| 02 | `5:91` | Серии книг | pages/series | T7.6 |
| 03 | `5:146` | Чтение | pages/reader, widgets/reader-view | T7.13 |
| 04 | `5:166` | Чтение, значение слова | widgets/word-lookup-sheet | T7.14 |
| 05 | `5:204` | Словарь | pages/vocabulary-home | T7.7 |
| 06 | `6:94` | Знакомство | widgets/study-introduction | T7.9 |
| 07 | `6:131` | Практика, подсказка 3-й попытки | widgets/study-answer | T7.9 |
| 08 | `6:167` | Профиль | pages/profile | T7.12 |
| 09 | `6:257` | Настройки чтения | features/reader-settings, pages/reader | T7.14 |
| 10 | `6:294` | Спросить книгу | pages/book-qa | T7.11 |
| 11 | `17:1210` | Словарь, продолжить занятие | pages/vocabulary-home | T7.7 |
| 12 | `17:1261` | Настройка занятия | pages/study-setup | T7.9 |
| 13 | `17:1302` | Выбор слов | pages/study-setup | T7.9 |
| 14 | `17:1347` | Новая тема | features/manage-collection | T7.7 |
| 15 | `18:293` | Добавить слово | pages/add-word | T7.8 |
| 16 | `18:328` | Значение слова | pages/add-word | T7.8 |
| 17 | `18:362` | Найди пары | widgets/study-matching | T7.9 |
| 18 | `18:407` | Вставь слово | widgets/study-answer | T7.9 |
| 19 | `19:459` | Попробуй ещё | widgets/study-answer | T7.9 |
| 20 | `19:491` | Подсказка | widgets/study-answer | T7.9 |
| 21 | `19:525` | Вспомни слово | widgets/study-answer | T7.9 |
| 22 | `19:690` | Занятие завершено | pages/study-session | T7.9 |
| 23 | `20:611` | Неправильные глаголы | pages/irregular-verbs | T7.10 |
| 24 | `20:647` | Три формы глагола | widgets/study-verbs | T7.10 |
| 25 | `20:688` | Вспомни формы | widgets/study-verbs | T7.10 |
| 26 | `20:858` | Вопрос к книге, область поиска | pages/book-qa | T7.11 |
| 27 | `25:779` | Редактировать серию | pages/series, features/manage-series | T7.6 |
| 28 | `45:297` | Библиотека, свайп | pages/library, features/delete-book | T7.5 |
| 29 | `45:377` | Словарь, свайп | pages/vocabulary-home, features/delete-word | T7.5 |
| 30 | `45:438` | Темы, свайп | pages/vocabulary-home, features/manage-collection | T7.5 |
| 31 | `39:356` | Настройки профиля, удалить все данные | features/update-profile, features/delete-account | T7.12 |
| 32 | `40:216` | Добро пожаловать (имя не сохраняем, фаза аккаунтов) | pages/onboarding | T7.12 |
| 33 | `40:273` | Родной язык | pages/onboarding | T7.12 |
| 34 | `40:335` | Изучаемый язык | pages/onboarding | T7.12 |
| 35 | `40:401` | Твой уровень | pages/onboarding | T7.12 |
| 36 | `58:288` | Вход по почте | pages/auth (`SignInPage`) | T9.5 |
| 37 | `58:338` | Регистрация | pages/auth (`SignUpPage`) | T9.5 |
| 38 | `67:103` | Чтение, панели видны | widgets/reader-view | T7.13 |
| 39 | `67:120` | Чтение, панели скрыты | widgets/reader-view | T7.13 |
| 40 | `67:137` | Оглавление | widgets/reader-view | T7.13 |
| 41 | `68:176` | Вопрос к книге, загрузка | pages/book-qa | T7.11 |
| 42 | `68:211` | Библиотека, загрузка | pages/library | T7.6 |
| 43 | `95:1077` | Создать серию | pages/series | T7.6 |
| 44 | `95:1123` | Создать серию, заполнено | pages/series | T7.6 |
| 45 | `95:1240` | Добавить книгу в серию | pages/series | T7.6 |
| 46 | `95:1298` | Добавить книгу, пусто | pages/series | T7.6 |
| 47 | `95:1176` | Редактировать серию | pages/series | T7.6 |
| 48 | `95:1336` | Редактировать серию, лимит 20 | pages/series | T7.6 |
| 49 | `95:1443` | Редактировать серию, свайп тома | pages/series | T7.6 |
| 50 | `95:1505` | Удалить серию, диалог | pages/series | T7.6 |
| 51 | `95:1542` | Серии, пусто | pages/series | T7.6 |
| 52 | `106:1312` | Пустая библиотека | pages/library | T7.6 |
| 53 | `106:1466` | Слова темы | pages/collection | T7.7 |
| 54 | `106:1516` | Карточка слова | pages/word-card | T7.8 |
| 55 | `106:1569` | Заметка и темы | pages/word-card | T7.8 |
| 56 | `106:1366` | Пустой словарь | pages/vocabulary-home | T7.7 |
| 57 | `106:1405` | Пустая тема | pages/collection | T7.7 |
| 58 | `106:1717` | Поиск без результатов | pages/add-word | T7.8 |
| 59 | `106:1627` | Результат поиска | pages/add-word | T7.8 |
| 60 | `106:1673` | Лимит AI | pages/add-word | T7.8 |
| 61 | `107:1360` | Найти значение | widgets/word-lookup-sheet | T7.14 |
| 62 | `107:1401` | Выделение выражения | widgets/word-lookup-sheet | T7.14 |
| 63 | `107:1438` | Значение выражения | widgets/word-lookup-sheet | T7.14 |
| 64 | `107:1469` | Просмотр другого тома | pages/reader | T7.13 |
| 65 | `107:1494` | Тёмная читалка | widgets/reader-view | T7.13 |
| 66 | `107:1543` | Закладки | widgets/reader-view (вкладка «Закладки» листа «Навигация») | T8.7 |
| 67 | `108:1382` | Пустые закладки | widgets/reader-view | T8.7 (макет не открывался: лимит Figma, сделано по `EmptyState`) |
| 68 | `108:1436` | О приложении | pages/about | T7.12 |
| 69 | `108:1480` | Ошибка входа | pages/sign-in-error (запуск), pages/auth (`SignInPage`, карточка ошибки) | T7.12, T9.5 |
| 70 | `108:1516` | Сервер просыпается | widgets/server-wake-banner | T7.12 |
| 71 | `126:1448` | Диалог «Прекратить урок?» | features/start-study-session | T7.7 |
