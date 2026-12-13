import type { SeriesMembership } from './series-of-book';

export type SearchScope = {
  subtitle: string | null;
  lines: string[];
  note: string | null;
};

function ranges(volumes: readonly number[]): string {
  const groups: number[][] = [];
  for (const volume of [...volumes].sort((left, right) => left - right)) {
    const last = groups.at(-1);
    if (last !== undefined && volume === (last.at(-1) ?? 0) + 1) {
      last.push(volume);
    } else {
      groups.push([volume]);
    }
  }
  return groups
    .map((group) =>
      group.length === 1 ? String(group[0]) : `${String(group[0])}–${String(group.at(-1))}`,
    )
    .join(', ');
}

export function searchScope(
  membership: SeriesMembership | null,
  chapter: number | null,
): SearchScope {
  const place = chapter === null ? 'до твоего места' : `до твоего места в главе ${String(chapter)}`;
  if (membership === null) {
    return { subtitle: null, lines: [`Эта книга — ${place}`], note: null };
  }
  const { series, volume, earlier } = membership;
  const searched = earlier.filter((book) => book.status === 'ready').map((book) => book.volume);
  const skipped = earlier.filter((book) => book.status !== 'ready').map((book) => book.volume);
  const lines = [];
  if (searched.length > 0) {
    lines.push(`${searched.length === 1 ? 'Том' : 'Тома'} ${ranges(searched)} — целиком`);
  }
  lines.push(`Том ${String(volume)} — ${place}`);
  const notes = [];
  if (searched.length > 0) {
    notes.push('Предыдущие тома считаются прочитанными.');
  }
  if (skipped.length > 0) {
    notes.push(
      `${skipped.length === 1 ? 'Том' : 'Тома'} ${ranges(skipped)} ещё готовится и пропущен.`,
    );
  }
  return {
    subtitle: `Серия «${series.title}» · том ${String(volume)}`,
    lines,
    note: notes.length === 0 ? null : notes.join(' '),
  };
}
