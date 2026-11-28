import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useVocabularyList, type VocabularyItem, WordRow } from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import { AppText, EmptyState, ErrorState, LoadingState } from '@/shared/ui';

type Props = {
  collectionId?: string;
};

function itemKey(item: VocabularyItem): string {
  return item.id;
}

export function WordList({ collectionId }: Props) {
  const router = useRouter();
  const { data, isPending, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useVocabularyList({ collectionId });
  const openWord = useCallback(
    (item: VocabularyItem) => {
      router.push(`/word/${item.id}`);
    },
    [router],
  );
  const renderItem = useCallback(
    ({ item }: { item: VocabularyItem }) => <WordRow item={item} onPress={openWord} />,
    [openWord],
  );

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (data === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const items = data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <EmptyState
        title="Слов пока нет"
        description="Добавленные слова появятся здесь вместе со статусом подготовки карточки."
      />
    );
  }
  return (
    <FlashList
      data={items}
      keyExtractor={itemKey}
      renderItem={renderItem}
      ListFooterComponent={
        isFetchingNextPage ? <AppText tone="muted">Загружаем ещё…</AppText> : null
      }
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      }}
    />
  );
}
