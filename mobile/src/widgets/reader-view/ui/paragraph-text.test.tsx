import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import type { Bookmark } from '@/entities/bookmark';
import { readerPalette } from '@/features/reader-settings';

import { ParagraphText } from './paragraph-text';

const PARAGRAPH = { id: 7, position: 1, text: 'Alice was beginning to get very tired.' };

const NO_BOOKMARKS: readonly Bookmark[] = [];
const HIDDEN = { includeHiddenElements: true };

function bookmark(id: string, start: number, end: number): Bookmark {
  return {
    id,
    paragraph_id: PARAGRAPH.id,
    char_start: start,
    char_end: end,
    text: PARAGRAPH.text.slice(start, end),
    comment: null,
    chapter_index: 0,
    paragraph_position: PARAGRAPH.position,
    progress_percent: 1,
    created_at: '2026-01-01T00:00:00Z',
  };
}

async function renderParagraph(
  onSelectionChange = jest.fn(),
  bookmarks: readonly Bookmark[] = NO_BOOKMARKS,
  onBookmarkTouch = jest.fn(),
  onFlagActivate = jest.fn(),
) {
  await render(
    <ParagraphText
      paragraph={PARAGRAPH}
      fontSize={18}
      lineHeight={28}
      palette={readerPalette('light')}
      bookmarks={bookmarks}
      onSelectionChange={onSelectionChange}
      registerInput={jest.fn()}
      onBookmarkTouch={onBookmarkTouch}
      onFlagActivate={onFlagActivate}
    />,
  );
  return onSelectionChange;
}

describe('ParagraphText', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports the selected word with its position in the paragraph', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const onSelectionChange = await renderParagraph();

    await fireEvent(screen.getByTestId('paragraph-7'), 'selectionChange', {
      nativeEvent: { selection: { start: 6, end: 9 } },
    });

    expect(onSelectionChange).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        preview: 'was',
        span: { paragraphId: 7, charStart: 6, charEnd: 9 },
      }),
    );
  });

  it('keeps the system selection menu on Android, where hiding it drops the selection on release', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderParagraph();

    expect(screen.getByTestId('paragraph-7').props.contextMenuHidden).toBe(false);
  });

  it('hides the system menu on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderParagraph();

    expect(screen.getByTestId('paragraph-7').props.contextMenuHidden).toBe(true);
  });

  describe('bookmarks', () => {
    const LINES = [
      { text: 'Alice was beginning ', x: 0, y: 0, width: 200, height: 28 },
      { text: 'to get very tired.', x: 0, y: 28, width: 180, height: 28 },
    ];

    async function layOut() {
      await fireEvent(screen.getByTestId('bookmark-overlay', HIDDEN), 'textLayout', {
        nativeEvent: { lines: LINES },
      });
    }

    it('draws nothing extra for a paragraph without bookmarks', async () => {
      await renderParagraph();

      expect(screen.queryByTestId('bookmark-overlay', HIDDEN)).not.toBeOnTheScreen();
    });

    it('marks the bookmarked text under the paragraph', async () => {
      await renderParagraph(jest.fn(), [bookmark('b1', 6, 9)]);

      expect(screen.getByTestId('bookmark-overlay', HIDDEN)).toHaveTextContent(PARAGRAPH.text);
      expect(screen.getByText('was', HIDDEN)).toBeOnTheScreen();
    });

    it('reports the bookmark under a touch once the lines are known', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      const onBookmarkTouch = jest.fn();
      await renderParagraph(jest.fn(), [bookmark('b1', 6, 9)], onBookmarkTouch);
      await layOut();

      await fireEvent(screen.getByTestId('paragraph-7'), 'touchEnd', {
        nativeEvent: { locationX: 75, locationY: 10 },
      });
      await fireEvent(screen.getByTestId('paragraph-7'), 'touchEnd', {
        nativeEvent: { locationX: 180, locationY: 10 },
      });

      expect(onBookmarkTouch).toHaveBeenNthCalledWith(1, { id: 'b1', flag: false });
      expect(onBookmarkTouch).toHaveBeenNthCalledWith(2, null);
    });

    it('leaves the touches of a paragraph without bookmarks to the list', async () => {
      await renderParagraph();

      expect(screen.getByTestId('paragraph-7').props.onTouchEnd).toBeUndefined();
    });

    it('puts a flag in the margin at the line where the bookmark starts', async () => {
      await renderParagraph(jest.fn(), [bookmark('b1', 21, 24)]);
      await layOut();

      expect(screen.getByTestId('bookmark-flag-0')).toBeOnTheScreen();
    });

    it('reports a touch on the flag as the flag of its bookmark', async () => {
      const onBookmarkTouch = jest.fn();
      await renderParagraph(jest.fn(), [bookmark('b1', 21, 24)], onBookmarkTouch);
      await layOut();

      await fireEvent(screen.getByTestId('bookmark-flag-0'), 'touchEnd', { nativeEvent: {} });

      expect(onBookmarkTouch).toHaveBeenCalledWith({ id: 'b1', flag: true });
    });

    it('lets a screen reader open the bookmark from its flag', async () => {
      const onFlagActivate = jest.fn();
      await renderParagraph(jest.fn(), [bookmark('b1', 21, 24)], jest.fn(), onFlagActivate);
      await layOut();

      await fireEvent(screen.getByTestId('bookmark-flag-0'), 'accessibilityTap');

      expect(onFlagActivate).toHaveBeenCalledWith('b1');
    });
  });
});
