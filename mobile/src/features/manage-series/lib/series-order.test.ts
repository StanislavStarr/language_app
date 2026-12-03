import { moveEarlier, moveLater, withBook, withoutBook } from './series-order';

describe('series order', () => {
  it('moves a volume one place earlier', () => {
    expect(moveEarlier(['a', 'b', 'c'], 2)).toEqual(['a', 'c', 'b']);
  });

  it('moves a volume one place later', () => {
    expect(moveLater(['a', 'b', 'c'], 0)).toEqual(['b', 'a', 'c']);
  });

  it('keeps the order at the edges', () => {
    expect(moveEarlier(['a', 'b'], 0)).toEqual(['a', 'b']);
    expect(moveLater(['a', 'b'], 1)).toEqual(['a', 'b']);
  });

  it('removes a book and adds a book only once at the end', () => {
    expect(withoutBook(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(withBook(['a'], 'b')).toEqual(['a', 'b']);
    expect(withBook(['a', 'b'], 'b')).toEqual(['a', 'b']);
  });
});
