import { moveEarlier, moveLater, moveTo, withBook, withoutBook } from './series-order';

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

  it('moves a volume to any place', () => {
    expect(moveTo(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveTo(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveTo(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'b', 'c']);
  });

  it('ignores a move outside the list', () => {
    expect(moveTo(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
    expect(moveTo(['a', 'b'], 0, 2)).toEqual(['a', 'b']);
    expect(moveTo(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });

  it('removes a book and adds a book only once at the end', () => {
    expect(withoutBook(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(withBook(['a'], 'b')).toEqual(['a', 'b']);
    expect(withBook(['a', 'b'], 'b')).toEqual(['a', 'b']);
  });
});
