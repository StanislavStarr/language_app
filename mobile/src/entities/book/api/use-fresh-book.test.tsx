import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/api';

import { bookKeys } from './query-keys';
import { useFreshBook } from './use-fresh-book';

type ClientResult = { data?: unknown; response: Response };

const mockGet = jest.fn<Promise<ClientResult>, [string]>();

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  apiClient: { GET: (path: string) => mockGet(path) },
}));

describe('useFreshBook', () => {
  it('does not hand out a cached book until it has been loaded again', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(bookKeys.detail('b1'), { id: 'b1', paragraph_position: 0 });
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1_000);
    mockGet.mockResolvedValue({
      data: { id: 'b1', paragraph_position: 3 },
      response: new Response(null, { status: 200 }),
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = await renderHook(() => useFreshBook('b1'), { wrapper });

    expect(result.current.data).toBeUndefined();
    await waitFor(() => {
      expect(result.current.data).toEqual({ id: 'b1', paragraph_position: 3 });
    });
    queryClient.clear();
    jest.restoreAllMocks();
  });
});
