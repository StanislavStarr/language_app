import { useRouter } from 'expo-router';

import { useCollections } from '@/entities/collection';
import { confirmDeleteCollection, useDeleteCollection } from '@/features/manage-collection';
import { StudyStartButton, UnfinishedStudyBanner } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { useWithoutHidden } from '@/shared/lib';
import { AppText, Button, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { CreateCollectionAction } from './create-collection-action';
import { NavigationRow } from './navigation-row';

export function VocabularyHomePage() {
  const router = useRouter();
  const { data: collections, isPending, error, refetch } = useCollections();
  const deleteCollection = useDeleteCollection();
  const visibleCollections = useWithoutHidden(collections ?? []);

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
      {visibleCollections.length === 0 ? (
        <AppText tone="muted">Тем пока нет. Создайте первую, чтобы группировать слова.</AppText>
      ) : (
        visibleCollections.map((collection) => (
          <NavigationRow
            key={collection.id}
            title={collection.name}
            subtitle={`Слов: ${String(collection.item_count)}`}
            onPress={() => {
              router.push(`/collection/${collection.id}`);
            }}
            onLongPress={() => {
              confirmDeleteCollection(collection.name, () => {
                deleteCollection(collection.id);
              });
            }}
          />
        ))
      )}
      <CreateCollectionAction />
    </Screen>
  );
}
