import { useMutation, useQueryClient } from '@tanstack/react-query';

import { seriesKeys } from '@/entities/book-line';
import { apiClient, unwrap } from '@/shared/api';

export function useDeleteSeries(seriesId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      unwrap(
        apiClient.DELETE('/api/v1/book-series/{series_id}', {
          params: { path: { series_id: seriesId } },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: seriesKeys.all() });
    },
  });
}
