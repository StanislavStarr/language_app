import type { Series, SeriesBook } from '../model/types';

export type SeriesMembership = {
  series: Series;
  volume: number;
  earlier: readonly SeriesBook[];
};

export function seriesOfBook(
  seriesList: readonly Series[],
  bookId: string,
): SeriesMembership | null {
  for (const series of seriesList) {
    const index = series.books.findIndex((book) => book.id === bookId);
    const volume = series.books[index];
    if (index !== -1 && volume !== undefined) {
      return { series, volume: volume.volume, earlier: series.books.slice(0, index) };
    }
  }
  return null;
}

export function seriesLabels(seriesList: readonly Series[]): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const series of seriesList) {
    for (const book of series.books) {
      labels[book.id] = `Серия «${series.title}», том ${book.volume}`;
    }
  }
  return labels;
}
