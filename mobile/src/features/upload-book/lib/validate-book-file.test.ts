import { MAX_BOOK_FILE_BYTES } from '../config/limits';
import { validateBookFile } from './validate-book-file';

const file = (name: string, size: number | null) => ({ uri: `file:///${name}`, name, size });

describe('validateBookFile', () => {
  it.each(['book.epub', 'Book.FB2', 'story.txt'])('accepts %s', (name) => {
    expect(validateBookFile(file(name, 1000))).toBeNull();
  });

  it.each(['book.pdf', 'archive.zip', 'noextension'])(
    'rejects %s as an unsupported format',
    (name) => {
      expect(validateBookFile(file(name, 1000))?.code).toBe('unsupported_book_format');
    },
  );

  it('rejects a file over the size limit', () => {
    expect(validateBookFile(file('big.epub', MAX_BOOK_FILE_BYTES + 1))?.code).toBe(
      'file_too_large',
    );
  });

  it('accepts a file exactly at the limit or of unknown size', () => {
    expect(validateBookFile(file('edge.epub', MAX_BOOK_FILE_BYTES))).toBeNull();
    expect(validateBookFile(file('unknown.epub', null))).toBeNull();
  });
});
