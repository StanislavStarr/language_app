import { useRouter } from 'expo-router';

import { useCollections } from '@/entities/collection';
import { LevelChip } from '@/entities/user';
import { useDeleteCollection } from '@/features/manage-collection';
import { StudyStartButton, UnfinishedStudyBanner } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { useWithoutHidden } from '@/shared/lib';
import {
  AppText,
  Button,
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  SwipeableRow,
} from '@/shared/ui';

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
      <ScreenHeader title="Словарь" right={<LevelChip />} />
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
              subtitle={`Слов: ${String(collection.item_count)}`}
              onPress={() => {
                router.push(`/collection/${collection.id}`);
              }}
            />
          </SwipeableRow>
        ))
      )}
      <CreateCollectionAction />
    </Screen>
  );
}
