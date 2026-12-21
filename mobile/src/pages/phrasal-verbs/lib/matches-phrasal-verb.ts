import type { PhrasalVerb } from '@/entities/phrasal-verb';

export function matchesPhrasalVerb(verb: PhrasalVerb, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') {
    return true;
  }
  const translations = verb.meanings.flatMap((meaning) => meaning.translations);
  return [verb.expression, ...translations].some((text) => text.toLowerCase().includes(needle));
}

export function shortMeaning(verb: PhrasalVerb): string {
  const [first] = verb.meanings;
  if (first === undefined) {
    return '';
  }
  return first.translations.length > 0 ? first.translations.join(', ') : first.gloss;
}
