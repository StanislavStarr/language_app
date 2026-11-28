import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

type Variables = {
  meaningId: number;
  collectionIds: readonly string[];
  context: string | null;
  contextTranslation: string | null;
};

export function useAddWord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ meaningId, collectionIds, context, contextTranslation }: Variables) =>
      unwrap(
        apiClient.POST('/api/v1/vocabulary', {
          body: {
            source: 'manual',
            meaning_id: meaningId,
            collection_ids: [...collectionIds],
            context_sentence: context,
            context_translation: contextTranslation,
          },
        }),
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
      ]),
  });
}
