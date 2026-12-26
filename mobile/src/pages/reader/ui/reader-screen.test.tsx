import { render } from '@testing-library/react-native';

import { ReaderScreen } from './reader-screen';

const mockSchedule = jest.fn();
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReaderViewProps: {
  onFirstVisiblePosition?: (position: number) => void;
  onAsk?: () => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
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
  }) => {
    mockReaderViewProps.onFirstVisiblePosition = props.onFirstVisiblePosition;
    mockReaderViewProps.onAsk = props.onAsk;
    mockReaderViewProps.onBack = props.onBack;
    mockReaderViewProps.onOpenSettings = props.onOpenSettings;
    return null;
  },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));
jest.mock('../api/use-peek-translation', () => ({
  usePeekTranslation: () => ({ data: undefined, error: null }),
}));
jest.mock('@/widgets/word-lookup-sheet', () => ({ WordLookupSheet: () => null }));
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
});
