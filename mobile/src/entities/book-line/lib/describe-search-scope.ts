import type { SeriesBook } from '../model/types';
import type { SeriesMembership } from './series-of-book';

function volumeName(book: SeriesBook): string {
  return `том ${book.volume} «${book.title}»`;
}

export function describeSearchScope(membership: SeriesMembership | null): string {
  if (membership === null) {
    return 'Ищу только в прочитанной части этой книги.';
  }
  const { series, volume, earlier } = membership;
  if (earlier.length === 0) {
    return `Серия «${series.title}», том ${volume}: ищу только в прочитанной части этой книги.`;
  }
  const searched = earlier.filter((book) => book.status === 'ready');
  const skipped = earlier.filter((book) => book.status !== 'ready');
  const names = searched.map(volumeName).join(', ');
  const parts = [
    searched.length === 0
      ? `Серия «${series.title}»: ищу только в прочитанной части этой книги.`
      : `Серия «${series.title}»: ищу в ${names} целиком и в прочитанной части этой книги.`,
  ];
  if (skipped.length > 0) {
    const skippedNames = skipped.map(volumeName).join(', ');
    parts.push(`${skippedNames} ещё готовится и пропущен.`);
  }
  return parts.join(' ');
}
