import { useRouter } from 'expo-router';

import { useCollections } from '@/entities/collection';
import { confirmDeleteCollection, useDeleteCollection } from '@/features/manage-collection';
import { StudyStartButton, UnfinishedStudyBanner } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, ErrorState, FormError, LoadingState, Screen } from '@/shared/ui';

import { CreateCollectionAction } from './create-collection-action';
import { NavigationRow } from './navigation-row';

export function VocabularyHomePage() {
  const router = useRouter();
  const { data: collections, isPending, error, refetch } = useCollections();
  const removeCollection = useDeleteCollection();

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
  return (
    <Screen scrollable>
      <AppText variant="title">Словарь</AppText>
      <UnfinishedStudyBanner />
      <StudyStartButton />
      <Button
        label="Добавить слово"
        onPress={() => {
          router.push('/add-word');
        }}
      />
      <NavigationRow
        title="Все слова"
        onPress={() => {
          router.push('/collection/all');
        }}
      />
      <NavigationRow
        title="Неправильные глаголы"
        onPress={() => {
          router.push('/irregular-verbs');
        }}
      />
      <AppText variant="caption" tone="muted">
        Темы
      </AppText>
      {collections.length === 0 ? (
        <AppText tone="muted">Тем пока нет. Создайте первую, чтобы группировать слова.</AppText>
      ) : (
        collections.map((collection) => (
          <NavigationRow
            key={collection.id}
            title={collection.name}
            subtitle={`Слов: ${String(collection.item_count)}`}
            onPress={() => {
              router.push(`/collection/${collection.id}`);
            }}
            onLongPress={() => {
              if (!removeCollection.isPending) {
                removeCollection.reset();
                confirmDeleteCollection(collection.name, () => {
                  removeCollection.mutate(collection.id);
                });
              }
            }}
          />
        ))
      )}
      {removeCollection.error ? (
        <FormError message={getErrorMessage(removeCollection.error)} />
      ) : null}
      <CreateCollectionAction />
    </Screen>
  );
}
