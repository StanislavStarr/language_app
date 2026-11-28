import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { apiClient, unwrap } from '@/shared/api';

export function useCreateCollection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => unwrap(apiClient.POST('/api/v1/collections', { body: { name } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
  });
}
