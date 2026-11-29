import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { createQueryClient } from '@/shared/api';

import { useReadingProgress } from './use-reading-progress';

type ClientResult = { data?: unknown; response: Response };

const mockPut = jest.fn<Promise<ClientResult>, [string, unknown]>();

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  apiClient: { PUT: (path: string, options: unknown) => mockPut(path, options) },
}));

const queryClient = createQueryClient();

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function saved(position: number) {
  return Promise.resolve({
    data: { paragraph_position: position, progress_percent: 1 },
    response: new Response(null, { status: 200 }),
  });
}

describe('useReadingProgress', () => {
  let appStateListener: (state: AppStateStatus) => void = () => undefined;

  beforeEach(() => {
    mockPut.mockReset();
    mockPut.mockImplementation(() => saved(5));
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener;
      return { remove: jest.fn() };
    });
  });

  afterEach(() => {
    queryClient.clear();
    jest.restoreAllMocks();
  });

  it('saves the reported position to the book right away when the screen is closed', async () => {
    const { result, unmount } = await renderHook(() => useReadingProgress('b1', 0), { wrapper });

    result.current(5);
    await unmount();

    expect(mockPut).toHaveBeenCalledWith('/api/v1/books/{book_id}/progress', {
      params: { path: { book_id: 'b1' } },
      body: { paragraph_position: 5 },
    });
  });

  it('saves the position when the app goes to the background', async () => {
    const { result } = await renderHook(() => useReadingProgress('b1', 0), { wrapper });

    result.current(7);
    await act(() => {
      appStateListener('background');
    });

    expect(mockPut).toHaveBeenCalledTimes(1);
  });

  it('does not save when the app comes back to the foreground', async () => {
    const { result } = await renderHook(() => useReadingProgress('b1', 0), { wrapper });

    result.current(7);
    await act(() => {
      appStateListener('active');
    });

    expect(mockPut).not.toHaveBeenCalled();
  });

  it('does not save a position the server already has', async () => {
    const { result, unmount } = await renderHook(() => useReadingProgress('b1', 5), { wrapper });

    result.current(5);
    await unmount();

    expect(mockPut).not.toHaveBeenCalled();
  });
});
