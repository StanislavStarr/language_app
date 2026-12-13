import type { Book } from '@/entities/book';

export type ShelfRow =
  | { kind: 'section'; id: string; title: string; withAction: boolean }
  | { kind: 'empty'; id: string }
  | { kind: 'book'; id: string; book: Book };

export const SHELF_SECTION_ID = 'shelf';
export const DEMO_SECTION_ID = 'demo';

export function shelfRows(books: readonly Book[]): ShelfRow[] {
  const own = books.filter((book) => !book.is_demo);
  const demo = books.filter((book) => book.is_demo);
  const rows: ShelfRow[] = [
    { kind: 'section', id: SHELF_SECTION_ID, title: 'На моей полке', withAction: true },
    ...(own.length === 0 ? [{ kind: 'empty', id: 'empty' } as const] : []),
    ...own.map((book) => ({ kind: 'book', id: book.id, book }) as const),
  ];
  if (demo.length > 0 && __DEV__) {
    rows.push({ kind: 'section', id: DEMO_SECTION_ID, title: 'Демо-книги', withAction: false });
    rows.push(...demo.map((book) => ({ kind: 'book', id: book.id, book }) as const));
  }
  return rows;
}
