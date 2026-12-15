import { useState } from 'react';

import { MAX_BOOKS_PER_SERIES } from '../config/limits';
import { moveEarlier, moveLater, moveTo, withBook, withoutBook } from '../lib/series-order';

export type SeriesDraft = {
  title: string;
  bookIds: readonly string[];
  full: boolean;
  ready: boolean;
  setTitle: (title: string) => void;
  add: (bookId: string) => void;
  remove: (bookId: string) => void;
  moveUp: (index: number) => void;
  moveDown: (index: number) => void;
  move: (from: number, to: number) => void;
};

export function useSeriesDraft(
  initialTitle: string,
  initialBookIds: readonly string[],
): SeriesDraft {
  const [title, setTitle] = useState(initialTitle);
  const [bookIds, setBookIds] = useState<readonly string[]>(initialBookIds);

  return {
    title,
    bookIds,
    full: bookIds.length >= MAX_BOOKS_PER_SERIES,
    ready: title.trim() !== '' && bookIds.length > 0,
    setTitle,
    add: (bookId) => {
      setBookIds((current) => withBook(current, bookId));
    },
    remove: (bookId) => {
      setBookIds((current) => withoutBook(current, bookId));
    },
    moveUp: (index) => {
      setBookIds((current) => moveEarlier(current, index));
    },
    moveDown: (index) => {
      setBookIds((current) => moveLater(current, index));
    },
    move: (from, to) => {
      setBookIds((current) => moveTo(current, from, to));
    },
  };
}
