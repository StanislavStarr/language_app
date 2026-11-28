import { useVocabularyItem } from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import { ErrorState, LoadingState } from '@/shared/ui';

import { WordCardContent } from './word-card-content';

type Props = {
  itemId: string;
};

export function WordCardPage({ itemId }: Props) {
  const { data: item, isPending, error, refetch } = useVocabularyItem(itemId);

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (item === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return <WordCardContent item={item} />;
}
