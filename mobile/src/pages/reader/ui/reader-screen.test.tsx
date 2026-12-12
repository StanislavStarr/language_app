import { render } from '@testing-library/react-native';

import { ReaderScreen } from './reader-screen';

const mockSchedule = jest.fn();
const mockReaderViewProps: {
  onFirstVisiblePosition?: (position: number) => void;
  toolbarAction?: unknown;
} = {};

jest.mock('@/features/save-reading-progress', () => ({
  useReadingProgress: () => mockSchedule,
}));
jest.mock('@/features/reader-settings', () => ({
  useReaderSettingsHydrated: () => true,
}));
jest.mock('@/entities/book', () => ({
  chapterIndexAt: () => 0,
  useChapter: () => ({ data: { chapter_index: 0, title: 'One', paragraphs: [] } }),
}));
jest.mock('@/widgets/reader-view', () => ({
  ReaderView: (props: {
    onFirstVisiblePosition: (position: number) => void;
    toolbarAction?: unknown;
  }) => {
    mockReaderViewProps.onFirstVisiblePosition = props.onFirstVisiblePosition;
    mockReaderViewProps.toolbarAction = props.toolbarAction;
    return null;
  },
}));
jest.mock('@/features/ask-book', () => ({ AskBookButton: () => null }));
jest.mock('@/widgets/word-lookup-sheet', () => ({ WordLookupSheet: () => null }));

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
  is_demo: false,
  paragraph_position: 5,
  progress_percent: 50,
  last_read_at: null,
} as const;

describe('ReaderScreen', () => {
  beforeEach(() => {
    mockSchedule.mockReset();
  });

  it('reports the first visible paragraph while reading', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} />);

    mockReaderViewProps.onFirstVisiblePosition?.(7);

    expect(mockSchedule).toHaveBeenCalledWith(7);
  });

  it('offers the question button in the toolbar only while reading', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} />);
    expect(mockReaderViewProps.toolbarAction).toBeTruthy();

    await render(<ReaderScreen book={BOOK} toc={[]} peekPosition={2} />);
    expect(mockReaderViewProps.toolbarAction).toBeUndefined();
  });

  it('never reports a position when a source is only being looked at', async () => {
    await render(<ReaderScreen book={BOOK} toc={[]} peekPosition={2} />);

    mockReaderViewProps.onFirstVisiblePosition?.(2);
    mockReaderViewProps.onFirstVisiblePosition?.(3);

    expect(mockSchedule).not.toHaveBeenCalled();
  });
});
