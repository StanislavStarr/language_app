import { act, render } from '@testing-library/react-native';

import { ReaderScreen } from './reader-screen';

const mockSchedule = jest.fn();
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReaderViewProps: {
  onFirstVisiblePosition?: (position: number) => void;
  onAsk?: () => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
  onLookup?: (selection: {
    span: { paragraphId: number; charStart: number; charEnd: number };
    text: string;
  }) => void;
  registerSelectionReset?: (reset: (() => void) | null) => void;
} = {};
const mockSheets: {
  lookup?: { target: unknown; onClose: () => void; onBookmark?: () => void };
  passage?: { target: unknown; onClose: () => void; onBookmark?: () => void };
} = {};

jest.mock('@/features/save-reading-progress', () => ({
  useReadingProgress: () => mockSchedule,
}));
jest.mock('@/features/reader-settings', () => ({
  useReaderSettingsHydrated: () => true,
}));
let mockFreePlan = false;

jest.mock('@/entities/user', () => ({
  useIsFreePlan: () => mockFreePlan,
}));
jest.mock('@/entities/phrasal-verb', () => ({
  useListedPhrasalVerbTexts: () => ({ data: new Set<string>() }),
}));
jest.mock('@/entities/book', () => ({
  chapterIndexAt: () => 0,
  useChapter: () => ({ data: { chapter_index: 0, title: 'One', paragraphs: [] } }),
}));
jest.mock('@/widgets/reader-view', () => ({
  ReaderView: (props: {
    onFirstVisiblePosition: (position: number) => void;
    onAsk?: () => void;
    onBack: () => void;
    onOpenSettings: () => void;
    onLookup: (selection: {
      span: { paragraphId: number; charStart: number; charEnd: number };
      text: string;
    }) => void;
    registerSelectionReset?: (reset: (() => void) | null) => void;
  }) => {
    mockReaderViewProps.onFirstVisiblePosition = props.onFirstVisiblePosition;
    mockReaderViewProps.onAsk = props.onAsk;
    mockReaderViewProps.onBack = props.onBack;
    mockReaderViewProps.onOpenSettings = props.onOpenSettings;
    mockReaderViewProps.onLookup = props.onLookup;
    mockReaderViewProps.registerSelectionReset = props.registerSelectionReset;
    return null;
  },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));
jest.mock('../api/use-peek-translation', () => ({
  usePeekTranslation: () => ({ data: undefined, error: null }),
}));
jest.mock('@/widgets/word-lookup-sheet', () => ({
  WordLookupSheet: (props: { target: unknown; onClose: () => void; onBookmark?: () => void }) => {
    mockSheets.lookup = props;
    return null;
  },
}));
jest.mock('./passage-translation-sheet', () => ({
  PassageTranslationSheet: (props: {
    target: unknown;
    onClose: () => void;
    onBookmark?: () => void;
  }) => {
    mockSheets.passage = props;
    return null;
  },
}));
jest.mock('../api/use-delete-bookmark', () => ({ useDeleteBookmark: () => jest.fn() }));
jest.mock('./create-bookmark-sheet', () => ({ CreateBookmarkSheet: () => null }));
jest.mock('./edit-bookmark-sheet', () => ({ EditBookmarkSheet: () => null }));

const BOOK = {
  id: 'b1',
  title: 'Emma',
  author: null,
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 1,
  paragraph_count: 10,
  word_count: 100,
  has_cover: false,
  is_demo: false,
  paragraph_position: 5,
  progress_percent: 50,
  last_read_at: null,
} as const;

describe('ReaderScreen', () => {
  beforeEach(() => {
    mockSchedule.mockReset();
    mockBack.mockReset();
    mockPush.mockReset();
    mockFreePlan = false;
  });

  it('reports the first visible paragraph while reading', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} />);

    mockReaderViewProps.onFirstVisiblePosition?.(7);

    expect(mockSchedule).toHaveBeenCalledWith(7);
  });

  it('offers the question screen in the toolbar only while reading', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} />);
    expect(mockReaderViewProps.onAsk).toBeTruthy();
    mockReaderViewProps.onAsk?.();
    expect(mockPush).toHaveBeenCalledWith('/books/b1/questions');

    await render(<ReaderScreen book={BOOK} toc={[]} peekPosition={2} />);
    expect(mockReaderViewProps.onAsk).toBeUndefined();
  });

  it('sends a reader without a subscription from the question button to the subscription screen', async () => {
    mockFreePlan = true;
    await render(<ReaderScreen book={BOOK} toc={[]} />);

    mockReaderViewProps.onAsk?.();

    expect(mockPush).toHaveBeenCalledWith('/subscription');
    expect(mockPush).not.toHaveBeenCalledWith('/books/b1/questions');
  });

  it('opens the reading settings screen', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} />);

    mockReaderViewProps.onOpenSettings?.();

    expect(mockPush).toHaveBeenCalledWith('/reader-settings');
  });

  it('goes back from the reader header', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} />);

    mockReaderViewProps.onBack?.();

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('never reports a position when a source is only being looked at', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} peekPosition={2} />);

    mockReaderViewProps.onFirstVisiblePosition?.(2);
    mockReaderViewProps.onFirstVisiblePosition?.(3);

    expect(mockSchedule).not.toHaveBeenCalled();
  });

  describe('releasing the selected text', () => {
    const SPAN = { paragraphId: 4, charStart: 0, charEnd: 4 };

    async function openWith(text: string) {
      const reset = jest.fn();
      await render(<ReaderScreen book={BOOK} toc={[]} />);
      mockReaderViewProps.registerSelectionReset?.(reset);
      await act(() => {
        mockReaderViewProps.onLookup?.({ span: SPAN, text });
      });
      return reset;
    }

    it('gives the word sheet the selected text together with its place in the book', async () => {
      await openWith('very numerous');

      expect(mockSheets.lookup?.target).toEqual({
        kind: 'book',
        bookId: 'b1',
        text: 'very numerous',
        ...SPAN,
      });
    });

    it('clears the selection when the word sheet is closed', async () => {
      const reset = await openWith('bank');
      expect(mockSheets.lookup?.target).not.toBeNull();
      expect(reset).not.toHaveBeenCalled();

      await act(() => {
        mockSheets.lookup?.onClose();
      });

      expect(reset).toHaveBeenCalledTimes(1);
      expect(mockSheets.lookup?.target).toBeNull();
    });

    it('clears the selection when the translation sheet is closed', async () => {
      const reset = await openWith('There is much more');
      expect(mockSheets.passage?.target).not.toBeNull();

      await act(() => {
        mockSheets.passage?.onClose();
      });

      expect(reset).toHaveBeenCalledTimes(1);
      expect(mockSheets.passage?.target).toBeNull();
    });

    it('clears the selection when the sheet hands the text over to a bookmark', async () => {
      const reset = await openWith('bank');

      await act(() => {
        mockSheets.lookup?.onBookmark?.();
      });

      expect(reset).toHaveBeenCalledTimes(1);
    });

    it('closes the sheet normally while the reader is not ready to reset anything', async () => {
      await render(<ReaderScreen book={BOOK} toc={[]} />);
      await act(() => {
        mockReaderViewProps.onLookup?.({ span: SPAN, text: 'bank' });
      });

      await act(() => {
        mockSheets.lookup?.onClose();
      });

      expect(mockSheets.lookup?.target).toBeNull();
    });
  });
});
