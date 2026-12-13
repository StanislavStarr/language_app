import { useRouter } from 'expo-router';
import { useState } from 'react';

import { type Meaning, useLexemeMeanings } from '@/entities/lexeme';
import { trackEvent } from '@/shared/lib';

import { useAddWord } from '../api/use-add-word';
import { useAiMeanings } from '../api/use-ai-meanings';
import { MORE_MEANINGS_PAGE_SIZE } from '../config/limits';
import { mergeMeanings } from '../lib/merge-meanings';
import { savedItemId } from '../lib/saved-item-id';
import type { LookupTarget } from './lookup-target';

type Recommended = { meaningId: number; contextualTranslation: string | null };

type Input = {
  lexemeId: number;
  firstMeanings: readonly Meaning[];
  hasMore: boolean;
  recommended: Recommended | null;
  savedMeaningIds: readonly number[];
  target: LookupTarget;
  collectionIds: readonly string[];
  initialSelectedId: number | null;
  onAdded: () => void;
  onCardOpened?: () => void;
};

export function useMeaningChoice({
  lexemeId,
  firstMeanings,
  hasMore,
  recommended,
  savedMeaningIds,
  target,
  collectionIds,
  initialSelectedId,
  onAdded,
  onCardOpened,
}: Input) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId);
  const [showMore, setShowMore] = useState(false);
  const more = useLexemeMeanings({
    lexemeId,
    startOffset: 0,
    pageSize: MORE_MEANINGS_PAGE_SIZE,
    enabled: showMore,
  });
  const ai = useAiMeanings();
  const add = useAddWord();

  const meanings = mergeMeanings(
    firstMeanings,
    more.data?.pages.flatMap((page) => page.meanings) ?? [],
    ai.data?.meanings ?? [],
  );
  const selected = meanings.find((meaning) => meaning.id === selectedId);
  const selectedSaved = selected !== undefined && savedMeaningIds.includes(selected.id);
  const canShowMore = hasMore && (!showMore || more.hasNextPage);

  const loadMore = () => {
    if (showMore) {
      void more.fetchNextPage();
    } else {
      setShowMore(true);
    }
  };

  const addSelected = (extraCollectionId?: string) => {
    if (selected === undefined) {
      return;
    }
    const ids =
      extraCollectionId === undefined ? collectionIds : [...collectionIds, extraCollectionId];
    add.mutate(
      {
        target,
        meaningId: selected.id,
        collectionIds: ids,
        contextTranslation:
          selected.id === recommended?.meaningId ? recommended.contextualTranslation : null,
      },
      {
        onSuccess: () => {
          if (recommended !== null) {
            trackEvent('meaning_chosen', {
              accepted_recommendation: selected.id === recommended.meaningId,
            });
          }
          onAdded();
        },
        onError: (error) => {
          const itemId = savedItemId(error);
          if (itemId !== null) {
            router.push(`/word/${itemId}`);
            onCardOpened?.();
          }
        },
      },
    );
  };

  return {
    meanings,
    selected,
    selectedId,
    selectedSaved,
    canSaveOnCreate: selected !== undefined && !selectedSaved,
    select: setSelectedId,
    more,
    ai,
    add,
    canShowMore,
    loadMore,
    addSelected,
  };
}
