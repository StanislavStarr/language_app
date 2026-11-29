import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/api';

import { useBooks } from './use-books';

type ClientResult = { data?: unknown; response: Response };

const mockGet = jest.fn<Promise<ClientResult>, [string]>();

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  apiClient: { GET: (path: string) => mockGet(path) },
}));

function booksResponse(statuses: string[]) {
  return Promise.resolve({
    data: statuses.map((status, index) => ({ id: String(index), status })),
    response: new Response(null, { status: 200 }),
  });
}

const queryClient = createQueryClient();

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useBooks', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  afterEach(() => {
    queryClient.clear();
    jest.useRealTimers();
  });

  it('keeps polling while a book is processed and stops once every book is final', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    mockGet
      .mockReturnValueOnce(booksResponse(['parsing']))
      .mockReturnValueOnce(booksResponse(['ready']))
      .mockReturnValue(booksResponse(['ready']));
    const { result } = await renderHook(() => useBooks(), { wrapper });

    await waitFor(() => {
      expect(result.current.data).toEqual([{ id: '0', status: 'parsing' }]);
    });
    await jest.advanceTimersByTimeAsync(2_900);
    expect(mockGet).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(200);
    await waitFor(() => {
      expect(result.current.data).toEqual([{ id: '0', status: 'ready' }]);
    });
    const callsWhenReady = mockGet.mock.calls.length;
    await jest.advanceTimersByTimeAsync(10_000);

    expect(mockGet).toHaveBeenCalledTimes(callsWhenReady);
  });
});
