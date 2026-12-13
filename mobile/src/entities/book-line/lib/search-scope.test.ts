import type { Series } from '../model/types';
import { searchScope } from './search-scope';
import { seriesOfBook } from './series-of-book';

const SAGA: Series = {
  id: 's1',
  title: 'Страна Оз',
  books: [
    { id: 'b1', title: 'One', status: 'ready', volume: 1 },
    { id: 'b2', title: 'Two', status: 'ready', volume: 2 },
    { id: 'b3', title: 'Three', status: 'ready', volume: 3 },
  ],
};

describe('searchScope', () => {
  it('searches only the read part of a book outside a series', () => {
    expect(searchScope(null, 2)).toEqual({
      subtitle: null,
      lines: ['Эта книга — до твоего места в главе 2'],
      note: null,
    });
  });

  it('searches earlier volumes completely and the current one up to the place', () => {
    const scope = searchScope(seriesOfBook([SAGA], 'b3'), 2);

    expect(scope.subtitle).toBe('Серия «Страна Оз» · том 3');
    expect(scope.lines).toEqual(['Тома 1–2 — целиком', 'Том 3 — до твоего места в главе 2']);
    expect(scope.note).toBe('Предыдущие тома считаются прочитанными.');
  });

  it('does not know the chapter before the contents are loaded', () => {
    expect(searchScope(seriesOfBook([SAGA], 'b1'), null).lines).toEqual([
      'Том 1 — до твоего места',
    ]);
  });

  it('skips a volume that is still being prepared and says so', () => {
    const saga: Series = {
      ...SAGA,
      books: SAGA.books.map((book) => (book.id === 'b2' ? { ...book, status: 'parsing' } : book)),
    };

    const scope = searchScope(seriesOfBook([saga], 'b3'), 1);

    expect(scope.lines[0]).toBe('Том 1 — целиком');
    expect(scope.note).toContain('Том 2 ещё готовится и пропущен.');
  });
});
