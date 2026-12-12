import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Collection } from '@/entities/collection';
import { useDeleteCollection } from '@/features/manage-collection';
import { wordsCount } from '@/shared/lib';
import { AppText, Button, SPACING, SwipeableRow } from '@/shared/ui';

import { NavigationRow } from './navigation-row';

type Props = {
  collections: readonly Collection[];
};

export function CollectionsSection({ collections }: Props) {
  const router = useRouter();
  const deleteCollection = useDeleteCollection();

  return (
    <View style={styles.section}>
      {collections.length === 0 ? (
        <AppText tone="muted">Тем пока нет. Создайте первую, чтобы группировать слова.</AppText>
      ) : (
        collections.map((collection) => (
          <SwipeableRow
            key={collection.id}
            rowId={collection.id}
            actionLabel="Удалить"
            actionAccessibilityLabel={`Удалить тему «${collection.name}»`}
            onAction={() => {
              deleteCollection({ id: collection.id, name: collection.name });
            }}
          >
            <NavigationRow
              title={collection.name}
              subtitle={wordsCount(collection.item_count)}
              onPress={() => {
                router.push(`/collection/${collection.id}`);
              }}
            />
          </SwipeableRow>
        ))
      )}
      <Button
        label="Создать тему"
        variant="secondary"
        onPress={() => {
          router.push('/collection/new');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
});
