import { z } from 'zod';

import { MAX_CONTEXT_LENGTH, MAX_LOOKUP_TEXT_LENGTH, MAX_LOOKUP_WORDS } from '../config/limits';

const textSchema = z
  .string()
  .trim()
  .min(1, 'Введите слово или выражение')
  .max(MAX_LOOKUP_TEXT_LENGTH, `Не длиннее ${String(MAX_LOOKUP_TEXT_LENGTH)} символов`)
  .refine((value) => value.split(/\s+/).length <= MAX_LOOKUP_WORDS, {
    message: `Не больше ${String(MAX_LOOKUP_WORDS)} слов`,
  });

const contextSchema = z
  .string()
  .trim()
  .max(MAX_CONTEXT_LENGTH, `Не длиннее ${String(MAX_CONTEXT_LENGTH)} символов`);

export type LookupQuery = { text: string; context: string | null };

export type LookupFormCheck =
  | { valid: true; query: LookupQuery }
  | { valid: false; errors: { text?: string; context?: string } };

export function checkLookupForm(text: string, context: string): LookupFormCheck {
  const textResult = textSchema.safeParse(text);
  const contextResult = contextSchema.safeParse(context);
  if (textResult.success && contextResult.success) {
    return {
      valid: true,
      query: { text: textResult.data, context: contextResult.data || null },
    };
  }
  return {
    valid: false,
    errors: {
      text: textResult.success ? undefined : textResult.error.issues[0]?.message,
      context: contextResult.success ? undefined : contextResult.error.issues[0]?.message,
    },
  };
}
