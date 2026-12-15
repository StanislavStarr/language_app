import { fireEvent, render, screen } from '@testing-library/react-native';

import { installFakeBackend, renderScreen } from '@/shared/testing';

import { BookCover } from './book-cover';

const COVER_URL = 'GET /api/v1/books/b1/cover';
const cleanups: (() => void)[] = [];

async function renderCover(props: Parameters<typeof BookCover>[0]) {
  const view = await renderScreen(<BookCover {...props} />);
  cleanups.push(view.cleanup);
}

describe('BookCover', () => {
  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => {
      cleanup();
    });
    jest.restoreAllMocks();
  });

  it.each([
    { compact: false, highlighted: false },
    { compact: true, highlighted: true },
  ])('draws the title in capitals (%j)', async (props) => {
    await render(<BookCover title="The Interpreter" {...props} />);

    expect(screen.getByText('THE INTERPRETER', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('asks nothing and draws the title for a book without a cover', async () => {
    const backend = installFakeBackend({});

    await renderCover({ title: 'Emma', coverOf: { id: 'b1', has_cover: false } });

    expect(screen.getByText('EMMA', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(backend.calls).toHaveLength(0);
  });

  it('draws the title first and swaps in the picture once it has loaded', async () => {
    installFakeBackend({ [COVER_URL]: { status: 200, body: { any: 'bytes' } } });

    await renderCover({ title: 'Emma', coverOf: { id: 'b1', has_cover: true } });
    expect(screen.getByText('EMMA', { includeHiddenElements: true })).toBeOnTheScreen();

    const image = await screen.findByTestId('book-cover-image');
    expect(image.props.source.uri).toMatch(/^data:image\/jpeg;base64,/);
    expect(screen.queryByText('EMMA', { includeHiddenElements: true })).not.toBeOnTheScreen();
  });

  it('keeps the drawn cover when the picture cannot be fetched', async () => {
    installFakeBackend({
      [COVER_URL]: {
        status: 404,
        body: { error: { code: 'book_cover_not_found', message: 'x' } },
      },
    });

    await renderCover({ title: 'Emma', coverOf: { id: 'b1', has_cover: true } });

    expect(await screen.findByText('EMMA', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByTestId('book-cover-image')).not.toBeOnTheScreen();
  });

  it('falls back to the drawn cover when the picture cannot be decoded', async () => {
    installFakeBackend({ [COVER_URL]: { status: 200, body: { any: 'bytes' } } });
    await renderCover({ title: 'Emma', coverOf: { id: 'b1', has_cover: true } });

    await fireEvent(await screen.findByTestId('book-cover-image'), 'error');

    expect(screen.queryByTestId('book-cover-image')).not.toBeOnTheScreen();
    expect(screen.getByText('EMMA', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it.each([false, true])('keeps the cover size (compact=%s)', async (compact) => {
    installFakeBackend({ [COVER_URL]: { status: 200, body: { any: 'bytes' } } });
    await renderCover({ title: 'Emma', compact, coverOf: { id: 'b1', has_cover: true } });

    expect(await screen.findByTestId('book-cover-image')).toHaveStyle({
      width: compact ? 60 : 76,
      height: compact ? 86 : 108,
    });
  });
});
