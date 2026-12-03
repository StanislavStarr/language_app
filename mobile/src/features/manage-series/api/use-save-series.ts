import { useMutation, useQueryClient } from '@tanstack/react-query';

import { seriesKeys } from '@/entities/book-line';
import { apiClient, unwrap } from '@/shared/api';

type Draft = {
  title: string;
  bookIds: readonly string[];
};

export function useSaveSeries(seriesId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ title, bookIds }: Draft) => {
      const body = { title, book_ids: [...bookIds] };
      return seriesId === null
        ? unwrap(apiClient.POST('/api/v1/book-series', { body }))
        : unwrap(
            apiClient.PUT('/api/v1/book-series/{series_id}', {
              params: { path: { series_id: seriesId } },
              body,
            }),
          );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: seriesKeys.all() });
    },
  });
}
