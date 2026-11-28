import { AppText, Screen } from '@/shared/ui';

import { CollectionDetails } from './collection-details';
import { WordList } from './word-list';

type Props = {
  collectionId?: string;
};

export function CollectionPage({ collectionId }: Props) {
  return (
    <Screen>
      {collectionId === undefined ? (
        <>
          <AppText variant="title">Все слова</AppText>
          <WordList />
        </>
      ) : (
        <CollectionDetails collectionId={collectionId} />
      )}
    </Screen>
  );
}
