import { useMutation, useQueryClient } from '@tanstack/react-query';

import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

export function useUpdateWordNote(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (personalNote: string | null) =>
      unwrap(
        apiClient.PATCH('/api/v1/vocabulary/{item_id}', {
          params: { path: { item_id: itemId } },
          body: { personal_note: personalNote },
        }),
      ),
    onSuccess: (item) => {
      queryClient.setQueryData(vocabularyKeys.item(itemId), item);
    },
  });
}
