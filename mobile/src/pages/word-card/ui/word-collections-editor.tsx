import { StyleSheet, View } from 'react-native';

import { useCollections } from '@/entities/collection';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, ErrorState, FormError, LoadingState, SPACING } from '@/shared/ui';

import { useSetWordCollection } from '../api/use-set-word-collection';

type Props = {
  itemId: string;
  memberCollectionIds: readonly string[];
};

export function WordCollectionsEditor({ itemId, memberCollectionIds }: Props) {
  const { data: collections, isPending, error: loadError, refetch } = useCollections();
  const { mutate, isPending: saving, error } = useSetWordCollection(itemId);

  if (isPending && !loadError) {
    return <LoadingState />;
  }
  if (collections === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(loadError)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (collections.length === 0) {
    return <AppText tone="muted">Тем пока нет. Создайте тему на вкладке «Словарь».</AppText>;
  }
  return (
    <View style={styles.list}>
      {collections.map((collection) => {
        const member = memberCollectionIds.includes(collection.id);
        return (
          <Button
            key={collection.id}
            label={member ? `✓ ${collection.name}` : collection.name}
            variant={member ? 'primary' : 'secondary'}
            disabled={saving}
            onPress={() => {
              mutate({ collectionId: collection.id, member: !member });
            }}
          />
        );
      })}
      {error ? <FormError message={getErrorMessage(error)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.sm },
});
