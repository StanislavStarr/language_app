import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { type ReactElement, type ReactNode, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBooks } from '@/entities/book';
import { useVocabularyList, type VocabularyItem, WordRow } from '@/entities/vocabulary-item';
import { useDeleteWord } from '@/features/delete-word';
import { getErrorMessage } from '@/shared/api';
import { closeOpenSwipeRow, useWithoutHidden } from '@/shared/lib';
import { AppText, ErrorState, LoadingState, SPACING, SwipeableRow } from '@/shared/ui';

type Props = {
  collectionId?: string;
  header?: ReactNode;
  empty: ReactElement;
};

function itemKey(item: VocabularyItem): string {
  return item.id;
}

export function WordList({ collectionId, header, empty }: Props) {
  const router = useRouter();
  const { data, isPending, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useVocabularyList({ collectionId });
  const books = useBooks();
  const bookTitles = useMemo(
    () => new Map((books.data ?? []).map((book) => [book.id, book.title])),
    [books.data],
  );
  const openWord = useCallback(
    (item: VocabularyItem) => {
      router.push(`/word/${item.id}`);
    },
    [router],
  );
  const deleteWord = useDeleteWord();
  const loaded = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
  const items = useWithoutHidden(loaded);
  const renderItem = useCallback(
    ({ item }: { item: VocabularyItem }) => (
      <View style={styles.item}>
        <SwipeableRow
          rowId={item.id}
          actionLabel="Удалить"
          actionAccessibilityLabel={`Удалить слово «${item.lexeme.text}»`}
          onAction={() => {
            deleteWord({ id: item.id, name: item.lexeme.text });
          }}
        >
          <WordRow
            item={item}
            onPress={openWord}
            source={item.book_id === null ? undefined : bookTitles.get(item.book_id)}
          />
        </SwipeableRow>
      </View>
    ),
    [openWord, deleteWord, bookTitles],
  );

  const placeholder: ReactElement = (() => {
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
    return empty;
  })();

  return (
    <FlashList
      showsVerticalScrollIndicator={false}
      data={items}
      keyExtractor={itemKey}
      renderItem={renderItem}
      ListHeaderComponent={
        header === undefined ? null : <View style={styles.header}>{header}</View>
      }
      ListEmptyComponent={placeholder}
      ListFooterComponent={
        isFetchingNextPage ? <AppText tone="muted">Загружаем ещё…</AppText> : null
      }
      extraData={bookTitles}
      onScrollBeginDrag={closeOpenSwipeRow}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: SPACING.md, paddingBottom: SPACING.md },
  item: { marginBottom: SPACING.sm },
});
