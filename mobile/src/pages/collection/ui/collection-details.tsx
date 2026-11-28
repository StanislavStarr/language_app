import { useCollection } from '@/entities/collection';
import { getErrorMessage } from '@/shared/api';
import { ErrorState, LoadingState } from '@/shared/ui';

import { CollectionActions } from './collection-actions';
import { WordList } from './word-list';

type Props = {
  collectionId: string;
};

export function CollectionDetails({ collectionId }: Props) {
  const { data: collection, isPending, error, refetch } = useCollection(collectionId);

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (collection === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return (
    <>
      <CollectionActions collection={collection} />
      <WordList collectionId={collection.id} />
    </>
  );
}
