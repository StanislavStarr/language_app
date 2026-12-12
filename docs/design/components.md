# Компоненты

Статус: **есть** (в `mobile/src/shared/ui`, перекрашен токенами), **переделать**, **нет**. Компоненты в Figma
перечислены на странице 01 (`Components`), состояния уведомлений на странице 02 (`31:814`).

| Figma | Код | Статус | Задача |
| --- | --- | --- | --- |
| `Button/Primary`, `Secondary`, `Destructive` | `Button` | готово | T7.2 |
| `Input/Default`, `Focused`, `NeedsReview`, `Password` | `TextField` | готово | T7.2 |
| `Choice/*`, `Choice/Language level` | `OptionList` | готово | T7.2 |
| `Chip`, `Card`, `ProgressBar`, `Icon` | те же имена | готово | T7.2 |
| `Book/Cover`, `Book/List item`, `Book/Processing`, `Book/Error` | `BookCover`, `BookCard` (`entities/book`) | готово | T7.6 |
| `Vocabulary/Row` | `WordRow` (`entities/vocabulary-item`) | готово | T7.7 |
| `List/*swipe` | нет | нет | T7.5 |
| `Feedback/Toast` | `BottomNotice`, `widgets/notice-host` | переделать | T7.4 |
| `Feedback/Inline state`, `Feedback/Loading` | `ErrorState`, `EmptyState`, `LoadingState` | `Feedback` (обёртки сохранены) | T7.2 |
| `Navigation/*` | `tabs-layout` | переделать | T7.3 |
| `Contents/Chapter`, `Reader/Toolbar action` | читалка | переделать | T7.13 |
| `Dialog/Delete series`, `Dialog/Stop lesson` (макет 71, `126:1448`) | `ConfirmDialog` (`shared/ui`) | готово | T7.6, T7.7 |
| `Dialog/Delete all data` | диалог профиля | переделать | T7.12 |
| `Character/Bookmark` | нет | нет | при необходимости |
