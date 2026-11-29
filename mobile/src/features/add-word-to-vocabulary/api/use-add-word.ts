import { useMutation, useQueryClient } from '@tanstack/react-query';

import { collectionKeys } from '@/entities/collection';
import { vocabularyKeys } from '@/entities/vocabulary-item';
import { apiClient, unwrap } from '@/shared/api';

import type { LookupTarget } from '../model/lookup-target';
import { lookupKeys } from './lookup-keys';

type Variables = {
  target: LookupTarget;
  meaningId: number;
  collectionIds: readonly string[];
  contextTranslation: string | null;
};

export function useAddWord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ target, meaningId, collectionIds, contextTranslation }: Variables) =>
      unwrap(
        apiClient.POST('/api/v1/vocabulary', {
          body:
            target.kind === 'manual'
              ? {
                  source: 'manual',
                  meaning_id: meaningId,
                  collection_ids: [...collectionIds],
                  context_sentence: target.context,
                  context_translation: contextTranslation,
                }
              : {
                  source: 'book',
                  meaning_id: meaningId,
                  collection_ids: [...collectionIds],
                  context_translation: contextTranslation,
                  book_id: target.bookId,
                  paragraph_id: target.paragraphId,
                  char_start: target.charStart,
                  char_end: target.charEnd,
                },
        }),
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vocabularyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: collectionKeys.all() }),
        queryClient.invalidateQueries({ queryKey: lookupKeys.all(), refetchType: 'none' }),
      ]),
  });
}
