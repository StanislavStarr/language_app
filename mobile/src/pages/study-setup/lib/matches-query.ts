import type { VocabularyItem } from '@/entities/vocabulary-item';

export function matchesQuery(item: VocabularyItem, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') {
    return true;
  }
  return [item.lexeme.text, ...item.meaning.translations].some((text) =>
    text.toLowerCase().includes(needle),
  );
}
