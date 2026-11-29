import {
  BOOK_POLL_INTERVAL_MS,
  bookPollInterval,
  isBookProcessing,
  isBookReadable,
} from './book-status';

describe('book status', () => {
  it.each([
    ['uploaded', true],
    ['parsing', true],
    ['indexing', true],
    ['ready', false],
    ['failed', false],
  ] as const)('%s is processing: %s', (status, processing) => {
    expect(isBookProcessing(status)).toBe(processing);
  });

  it('polls while any book is still being processed', () => {
    expect(bookPollInterval([{ status: 'ready' }, { status: 'parsing' }])).toBe(
      BOOK_POLL_INTERVAL_MS,
    );
  });

  it('stops polling when every book is ready or failed', () => {
    expect(bookPollInterval([{ status: 'ready' }, { status: 'failed' }])).toBe(false);
    expect(bookPollInterval([])).toBe(false);
  });

  it.each([
    ['uploaded', false],
    ['parsing', false],
    ['indexing', true],
    ['ready', true],
    ['failed', false],
  ] as const)('%s is readable: %s', (status, readable) => {
    expect(isBookReadable(status)).toBe(readable);
  });
});
