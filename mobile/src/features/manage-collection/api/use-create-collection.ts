import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { apiClient, unwrap } from '@/shared/api';

export function useCreateCollection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ name, description }: { name: string; description?: string }) =>
      unwrap(apiClient.POST('/api/v1/collections', { body: { name, description } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
  });
}
