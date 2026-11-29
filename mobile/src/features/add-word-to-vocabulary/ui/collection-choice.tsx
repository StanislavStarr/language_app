import { StyleSheet, View } from 'react-native';

import { useCollections } from '@/entities/collection';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, ErrorState, LoadingState, SPACING } from '@/shared/ui';

type Props = {
  selectedIds: readonly string[];
  onToggle: (collectionId: string) => void;
};

export function CollectionChoice({ selectedIds, onToggle }: Props) {
  const { data: collections, isPending, error, refetch } = useCollections();

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (collections === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  if (collections.length === 0) {
    return <AppText tone="muted">Тем пока нет — слово попадёт в «Все слова».</AppText>;
  }
  return (
    <View style={styles.list}>
      {collections.map((collection) => {
        const selected = selectedIds.includes(collection.id);
        return (
          <Button
            key={collection.id}
            label={selected ? `✓ ${collection.name}` : collection.name}
            variant={selected ? 'primary' : 'secondary'}
            onPress={() => {
              onToggle(collection.id);
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.sm },
});
