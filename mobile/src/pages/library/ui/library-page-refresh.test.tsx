import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';

import { bookKeys } from '@/entities/book';
import { installFakeBackend, renderScreen } from '@/shared/testing';

import { LibraryPage } from './library-page';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('./book-list', () => {
  const { Pressable, Text } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    BookList: ({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) => (
      <>
        <Text>{refreshing ? 'spinner on' : 'spinner off'}</Text>
        <Pressable accessibilityRole="button" onPress={onRefresh}>
          <Text>Потянуть список</Text>
        </Pressable>
      </>
    ),
  };
});

const EMMA = {
  id: 'b1',
  title: 'Emma',
  author: 'Jane Austen',
  format: 'epub',
  status: 'ready',
  error_code: null,
  chapter_count: 3,
  paragraph_count: 100,
  word_count: 1000,
  is_demo: false,
  paragraph_position: 40,
  progress_percent: 40,
  last_read_at: null,
};

const QUERY_NOTIFY_DELAY_MS = 20;

function holdNextBooksRequest(): () => void {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  jest.mocked(globalThis.fetch).mockImplementationOnce(async () => {
    await gate;
    return new Response(JSON.stringify([EMMA]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  return release;
}

describe('LibraryPage refresh spinner', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('stays off while the list reloads in the background', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    const view = await renderScreen(<LibraryPage />);
    await screen.findByText('spinner off');
    const release = holdNextBooksRequest();

    await act(async () => {
      void view.queryClient.invalidateQueries({ queryKey: bookKeys.list() });
      await new Promise((resolve) => setTimeout(resolve, QUERY_NOTIFY_DELAY_MS));
    });

    expect(view.queryClient.isFetching({ queryKey: bookKeys.list() })).toBe(1);
    expect(screen.getByText('spinner off')).toBeOnTheScreen();
    await act(async () => {
      release();
    });
    view.cleanup();
  });

  it('spins while the list is pulled and stops when it has reloaded', async () => {
    installFakeBackend({ 'GET /api/v1/books': { status: 200, body: [EMMA] } });
    const view = await renderScreen(<LibraryPage />);
    await screen.findByText('spinner off');
    const release = holdNextBooksRequest();

    await fireEvent.press(screen.getByRole('button', { name: 'Потянуть список' }));

    expect(screen.getByText('spinner on')).toBeOnTheScreen();
    await act(async () => {
      release();
    });
    await waitFor(() => {
      expect(screen.getByText('spinner off')).toBeOnTheScreen();
    });
    view.cleanup();
  });
});
