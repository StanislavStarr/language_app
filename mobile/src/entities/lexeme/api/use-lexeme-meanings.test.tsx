import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/api';

import { useLexemeMeanings } from './use-lexeme-meanings';

type ClientResult = { data?: unknown; error?: unknown; response: Response };

const mockGet = jest.fn<Promise<ClientResult>, [string, unknown]>();

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  apiClient: { GET: (path: string, options: unknown) => mockGet(path, options) },
}));

function pageResponse(count: number, hasMore: boolean) {
  const meanings = Array.from({ length: count }, (_, id) => ({
    id,
    part_of_speech: 'noun',
    gloss: 'g',
    translations: [],
  }));
  return Promise.resolve({
    data: { meanings, has_more: hasMore },
    response: new Response(null, { status: 200 }),
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={createQueryClient()}>{children}</QueryClientProvider>;
}

describe('useLexemeMeanings', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('starts after the meanings shown on the lookup result and continues from there', async () => {
    mockGet.mockReturnValueOnce(pageResponse(3, true)).mockReturnValueOnce(pageResponse(1, false));
    const { result } = await renderHook(
      () => useLexemeMeanings({ lexemeId: 5, startOffset: 3, pageSize: 3 }),
      {
        wrapper,
      },
    );

    await waitFor(() => {
      expect(result.current.hasNextPage).toBe(true);
    });
    await result.current.fetchNextPage();

    await waitFor(() => {
      expect(result.current.data?.pages).toHaveLength(2);
    });
    expect(result.current.hasNextPage).toBe(false);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/api/v1/lexemes/{lexeme_id}/meanings', {
      params: { path: { lexeme_id: 5 }, query: { offset: 3, limit: 3 } },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/api/v1/lexemes/{lexeme_id}/meanings', {
      params: { path: { lexeme_id: 5 }, query: { offset: 6, limit: 3 } },
    });
  });

  it('does not request anything while disabled', async () => {
    await renderHook(
      () => useLexemeMeanings({ lexemeId: 5, startOffset: 3, pageSize: 3, enabled: false }),
      {
        wrapper,
      },
    );

    expect(mockGet).not.toHaveBeenCalled();
  });
});
