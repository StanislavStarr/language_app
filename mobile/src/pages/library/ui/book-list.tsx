import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Book, BookCard, isBookReadable } from '@/entities/book';
import { useDeleteBook } from '@/features/delete-book';
import { SPACING, SwipeableRow } from '@/shared/ui';

type Props = {
  books: readonly Book[];
  refreshing: boolean;
  onRefresh: () => void;
  seriesLabels: Readonly<Record<string, string>>;
};

function bookKey(book: Book): string {
  return book.id;
}

export function BookList({ books, refreshing, onRefresh, seriesLabels }: Props) {
  const router = useRouter();
  const deleteBook = useDeleteBook();
  const openBook = useCallback(
    (book: Book) => {
      if (isBookReadable(book.status)) {
        router.push(`/books/${book.id}/read`);
      }
    },
    [router],
  );
  const renderBook = useCallback(
    ({ item }: { item: Book }) => {
      const card = <BookCard book={item} onPress={openBook} seriesLabel={seriesLabels[item.id]} />;
      return (
        <View style={styles.item}>
          {item.is_demo ? (
            card
          ) : (
            <SwipeableRow
              rowId={item.id}
              actionLabel="Удалить"
              actionAccessibilityLabel={`Удалить книгу «${item.title}»`}
              onAction={() => {
                deleteBook({ id: item.id, name: item.title });
              }}
            >
              {card}
            </SwipeableRow>
          )}
        </View>
      );
    },
    [openBook, deleteBook, seriesLabels],
  );

  return (
    <FlashList
      data={books}
      keyExtractor={bookKey}
      renderItem={renderBook}
      refreshing={refreshing}
      onRefresh={onRefresh}
      extraData={seriesLabels}
    />
  );
}

const styles = StyleSheet.create({
  item: { marginBottom: SPACING.sm },
});
