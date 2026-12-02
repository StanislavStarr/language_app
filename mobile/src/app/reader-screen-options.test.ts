import { readerScreenOptions } from './reader-screen-options';

describe('readerScreenOptions', () => {
  it('titles the screen "Чтение" while reading', () => {
    expect(readerScreenOptions({ bookId: 'b1' }).title).toBe('Чтение');
    expect(readerScreenOptions(undefined).title).toBe('Чтение');
  });

  it('titles the screen as a fragment when a source is looked at', () => {
    expect(readerScreenOptions({ bookId: 'b1', position: '12' }).title).toBe('Фрагмент книги');
  });

  it('ignores a malformed position', () => {
    expect(readerScreenOptions({ bookId: 'b1', position: '12abc' }).title).toBe('Чтение');
  });
});
