import type { Series } from '../model/types';
import { describeSearchScope } from './describe-search-scope';
import { seriesLabels, seriesOfBook } from './series-of-book';

const SAGA: Series = {
  id: 's1',
  title: 'Saga',
  books: [
    { id: 'b1', title: 'One', status: 'ready', volume: 1 },
    { id: 'b2', title: 'Two', status: 'indexing', volume: 2 },
    { id: 'b3', title: 'Three', status: 'ready', volume: 3 },
  ],
};

describe('seriesOfBook', () => {
  it('finds the series, the volume and the earlier volumes of a book', () => {
    const membership = seriesOfBook([SAGA], 'b3');

    expect(membership?.series.title).toBe('Saga');
    expect(membership?.volume).toBe(3);
    expect(membership?.earlier.map((book) => book.id)).toEqual(['b1', 'b2']);
  });

  it('has nothing for a book outside every series', () => {
    expect(seriesOfBook([SAGA], 'b9')).toBeNull();
    expect(seriesOfBook([], 'b1')).toBeNull();
  });
});

describe('seriesLabels', () => {
  it('labels every book with its series and volume', () => {
    expect(seriesLabels([SAGA])).toEqual({
      b1: 'Серия «Saga», том 1',
      b2: 'Серия «Saga», том 2',
      b3: 'Серия «Saga», том 3',
    });
  });
});

describe('describeSearchScope', () => {
  it('searches only the read part of a book outside a series', () => {
    expect(describeSearchScope(null)).toBe('Ищу только в прочитанной части этой книги.');
  });

  it('searches only the read part of the first volume', () => {
    expect(describeSearchScope(seriesOfBook([SAGA], 'b1'))).toBe(
      'Серия «Saga», том 1: ищу только в прочитанной части этой книги.',
    );
  });

  it('names the earlier volumes that are searched completely and the skipped ones', () => {
    expect(describeSearchScope(seriesOfBook([SAGA], 'b3'))).toBe(
      'Серия «Saga»: ищу в том 1 «One» целиком и в прочитанной части этой книги. ' +
        'том 2 «Two» ещё готовится и пропущен.',
    );
  });

  it('skips every earlier volume that is not ready', () => {
    const unfinished: Series = {
      id: 's2',
      title: 'Late',
      books: [
        { id: 'a', title: 'A', status: 'parsing', volume: 1 },
        { id: 'b', title: 'B', status: 'ready', volume: 2 },
      ],
    };

    expect(describeSearchScope(seriesOfBook([unfinished], 'b'))).toBe(
      'Серия «Late»: ищу только в прочитанной части этой книги. том 1 «A» ещё готовится и пропущен.',
    );
  });
});
