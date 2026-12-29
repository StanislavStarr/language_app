import { toApiError } from './api-error';

const ERROR_MESSAGES = {
  network_error: 'Нет связи с сервером. Проверьте подключение к интернету.',
  unknown_error: 'Что-то пошло не так. Попробуйте ещё раз.',
  validation_error: 'Проверьте введённые данные.',
  not_found: 'Ничего не найдено.',
  method_not_allowed: 'Это действие недоступно.',
  http_error: 'Сервер не смог обработать запрос.',
  internal_error: 'Ошибка на сервере. Попробуйте позже.',
  database_unavailable: 'Сервер временно недоступен. Попробуйте через минуту.',
  invalid_credentials: 'Неверный адрес или пароль.',
  invalid_refresh_token: 'Сессия закончилась. Войдите снова.',
  email_not_verified: 'Адрес не подтверждён. Введите код из письма.',
  invalid_code: 'Код неверный или устарел. Запросите новый.',
  email_taken: 'Аккаунт с таким адресом уже есть. Войдите или восстановите пароль.',
  weak_password: 'Пароль не подходит. Проверьте требования ниже.',
  too_many_attempts: 'Слишком много попыток входа. Подождите и повторите позже.',
  token_missing: 'Нужно войти заново.',
  token_invalid: 'Нужно войти заново.',
  token_expired: 'Сессия истекла. Входим заново…',
  language_not_found: 'Язык не найден.',
  usage_limit_exceeded: 'Достигнут дневной лимит. Попробуйте завтра.',
  plan_required: 'Эта функция доступна с подпиской.',
  rate_limited: 'Слишком много запросов. Подождите немного.',
  invalid_webhook_secret: 'Служебный запрос отклонён.',
  support_disabled: 'Поддержка в чате пока недоступна.',
  support_unavailable: 'Поддержка в чате временно недоступна. Попробуйте позже.',
  lexeme_not_found: 'Слово не найдено.',
  meaning_not_found: 'Значение не найдено.',
  ai_temporarily_unavailable: 'Подсказки ИИ временно недоступны. Попробуйте позже.',
  vocabulary_item_not_found: 'Слова нет в вашем словаре.',
  already_in_vocabulary: 'Это значение уже есть в вашем словаре.',
  invalid_cursor: 'Список устарел. Обновите его.',
  collection_not_found: 'Тема не найдена.',
  collection_name_taken: 'Тема с таким названием уже есть.',
  collection_limit_reached: 'Достигнут предел количества тем.',
  file_too_large: 'Файл больше 10 МБ.',
  unsupported_book_format: 'Формат не поддерживается. Нужен EPUB, FB2 или TXT.',
  book_limit_reached: 'Достигнут предел количества книг. Удалите ненужную книгу.',
  book_cover_not_found: 'У книги нет обложки.',
  book_not_found: 'Книга не найдена.',
  bookmark_not_found: 'Закладка не найдена. Возможно, она уже удалена.',
  invalid_bookmark_span: 'Выделите фрагмент до 300 символов внутри одного абзаца.',
  bookmark_overlaps: 'Это место уже отмечено закладкой.',
  bookmark_limit_reached: 'В книге слишком много закладок. Удалите ненужные.',
  demo_book_read_only: 'Демо-книгу нельзя удалить.',
  book_not_ready: 'Книга ещё обрабатывается.',
  invalid_span: 'Выделите от одного до трёх слов, не длиннее 100 символов.',
  phrase_not_allowed: 'Больше двух слов бывает только у фразовых глаголов из списка.',
  phrase_crosses_sentence: 'Выражение не должно переходить в другое предложение.',
  book_not_indexed: 'Книга ещё не готова к вопросам. Попробуйте чуть позже.',
  series_not_found: 'Серия не найдена. Возможно, она уже удалена.',
  book_already_in_series: 'Эта книга уже входит в другую серию.',
  series_limit_reached: 'Достигнут предел количества серий.',
  paragraph_not_found: 'Этот абзац не найден в книге.',
  not_enough_words: 'Для занятия нужно хотя бы два слова с готовой карточкой.',
  invalid_study_items: 'Некоторые выбранные слова ещё не готовы к занятию.',
  study_session_not_found: 'Занятие не найдено.',
  study_session_not_active: 'Это занятие уже закончено или заменено новым.',
  invalid_study_progress: 'Не удалось сохранить прогресс занятия.',
  chapter_not_found: 'Глава не найдена.',
  invalid_progress_position: 'Не удалось сохранить место чтения.',
} as const;

type KnownErrorCode = keyof typeof ERROR_MESSAGES;

function isKnownErrorCode(code: string): code is KnownErrorCode {
  return Object.hasOwn(ERROR_MESSAGES, code);
}

export function getErrorMessage(error: unknown): string {
  const { code } = toApiError(error);
  return isKnownErrorCode(code) ? ERROR_MESSAGES[code] : ERROR_MESSAGES.unknown_error;
}
