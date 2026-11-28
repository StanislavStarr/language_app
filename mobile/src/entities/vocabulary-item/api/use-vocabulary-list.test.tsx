import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/api';

import { useVocabularyList } from './use-vocabulary-list';

type ClientResult = { data?: unknown; error?: unknown; response: Response };

const mockGet = jest.fn<Promise<ClientResult>, [string, unknown]>();

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  apiClient: { GET: (path: string, options: unknown) => mockGet(path, options) },
}));

function pageResponse(ids: string[], nextCursor: string | null) {
  return Promise.resolve({
    data: { items: ids.map((id) => ({ id })), next_cursor: nextCursor },
    response: new Response(null, { status: 200 }),
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={createQueryClient()}>{children}</QueryClientProvider>;
}

describe('useVocabularyList', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('requests the next page with the cursor of the previous one', async () => {
    mockGet
      .mockReturnValueOnce(pageResponse(['a', 'b'], 'cursor-1'))
      .mockReturnValueOnce(pageResponse(['c'], null));
    const { result } = await renderHook(() => useVocabularyList({ collectionId: 'col-1' }), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(1);
    });
    expect(result.current.hasNextPage).toBe(true);
    await result.current.fetchNextPage();

    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(2);
    });
    expect(result.current.hasNextPage).toBe(false);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/api/v1/vocabulary', {
      params: { query: { collection_id: 'col-1', cursor: null } },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/api/v1/vocabulary', {
      params: { query: { collection_id: 'col-1', cursor: 'cursor-1' } },
    });
  });
});
