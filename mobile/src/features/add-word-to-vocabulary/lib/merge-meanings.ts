import type { Meaning } from '@/entities/lexeme';

export function mergeMeanings(...groups: readonly (readonly Meaning[])[]): Meaning[] {
  const seen = new Set<number>();
  return groups.flat().filter((meaning) => {
    if (seen.has(meaning.id)) {
      return false;
    }
    seen.add(meaning.id);
    return true;
  });
}
