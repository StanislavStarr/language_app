import { z } from 'zod';

import { MAX_SELECTION_CHARS, MAX_VOCABULARY_WORDS, vocabularyVerdict } from '@/entities/lexeme';

import { MAX_CONTEXT_LENGTH } from '../config/limits';

const textSchema = z
  .string()
  .trim()
  .min(1, 'Введите слово или выражение')
  .max(MAX_SELECTION_CHARS, `Не длиннее ${String(MAX_SELECTION_CHARS)} символов`);

const contextSchema = z
  .string()
  .trim()
  .max(MAX_CONTEXT_LENGTH, `Не длиннее ${String(MAX_CONTEXT_LENGTH)} символов`);

const WORD_LIMIT_MESSAGE = `Не больше ${String(MAX_VOCABULARY_WORDS)} слов`;
const NOT_LISTED_MESSAGE = `Больше ${String(MAX_VOCABULARY_WORDS)} слов бывает только у фразовых глаголов из списка`;

export type LookupQuery = { text: string; context: string | null };

export type LookupFormCheck =
  | { valid: true; query: LookupQuery }
  | { valid: false; errors: { text?: string; context?: string } };

function wordLimitError(
  text: string,
  listedPhrasalVerbs: ReadonlySet<string> | undefined,
): string | undefined {
  const verdict = vocabularyVerdict(text, listedPhrasalVerbs);
  if (verdict === 'too_long') {
    return WORD_LIMIT_MESSAGE;
  }
  return verdict === 'not_listed' ? NOT_LISTED_MESSAGE : undefined;
}

export function checkLookupForm(
  text: string,
  context: string,
  listedPhrasalVerbs?: ReadonlySet<string>,
): LookupFormCheck {
  const textResult = textSchema.safeParse(text);
  const contextResult = contextSchema.safeParse(context);
  const textError = textResult.success
    ? wordLimitError(textResult.data, listedPhrasalVerbs)
    : textResult.error.issues[0]?.message;
  const contextError = contextResult.success ? undefined : contextResult.error.issues[0]?.message;
  if (textResult.success && contextResult.success && textError === undefined) {
    return {
      valid: true,
      query: { text: textResult.data, context: contextResult.data || null },
    };
  }
  return { valid: false, errors: { text: textError, context: contextError } };
}
