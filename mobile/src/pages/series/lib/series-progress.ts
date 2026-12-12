import { type Book, isBookFinished, isBookReadable } from '@/entities/book';
import type { Series } from '@/entities/book-line';

export type SeriesProgress = {
  percent: number;
  total: number;
  current: { volume: number; bookId: string; title: string; started: boolean } | null;
};

export function seriesProgress(series: Series, books: readonly Book[]): SeriesProgress {
  const progressOf = (bookId: string) =>
    books.find((book) => book.id === bookId)?.progress_percent ?? 0;
  const finished = (bookId: string) => isBookFinished({ progress_percent: progressOf(bookId) });
  const total = series.books.length;
  const sum = series.books.reduce((acc, volume) => acc + progressOf(volume.id), 0);
  const unfinished = series.books.find(
    (volume) => !finished(volume.id) && isBookReadable(volume.status),
  );
  return {
    percent: total === 0 ? 0 : Math.round(sum / total),
    total,
    current:
      unfinished === undefined
        ? null
        : {
            volume: unfinished.volume,
            bookId: unfinished.id,
            title: unfinished.title,
            started: progressOf(unfinished.id) > 0 || unfinished.volume > 1,
          },
  };
}
