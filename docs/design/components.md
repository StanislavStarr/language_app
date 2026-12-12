# Компоненты

Статус: **есть** (в `mobile/src/shared/ui`, перекрашен токенами), **переделать** (T7.2), **нет**. Компоненты в Figma
перечислены на странице 01 (`Components`), состояния уведомлений на странице 02 (`31:814`).

| Figma | Код | Статус | Задача |
| --- | --- | --- | --- |
| `Button/Primary`, `Secondary`, `Destructive` | `Button` | переделать | T7.2 |
| `Input/Default`, `Focused`, `NeedsReview`, `Password` | `TextField` | переделать | T7.2 |
| `Choice/*`, `Choice/Language level` | `OptionList` | переделать | T7.2 |
| `Chip` | нет | нет | T7.2 |
| `Book/Cover`, `Book/List item`, `Book/Processing`, `Book/Error` | `entities/book` | переделать | T7.6 |
| `Vocabulary/Row` | `entities/vocabulary` | переделать | T7.7 |
| `List/*swipe` | нет | нет | T7.5 |
| `Feedback/Toast` | `BottomNotice`, `widgets/notice-host` | переделать | T7.4 |
| `Feedback/Inline state`, `Feedback/Loading` | `ErrorState`, `EmptyState`, `LoadingState` | переделать в одно | T7.2 |
| `Navigation/*` | `tabs-layout` | переделать | T7.3 |
| `Contents/Chapter`, `Reader/Toolbar action` | читалка | переделать | T7.13 |
| `Dialog/Delete all data` | диалог профиля | переделать | T7.12 |
| `Character/Bookmark` | нет | нет | при необходимости |
