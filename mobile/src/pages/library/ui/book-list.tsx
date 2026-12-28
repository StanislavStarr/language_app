import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { type ReactNode, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Book, BookCard, isBookReadable } from '@/entities/book';
import { useDeleteBook } from '@/features/delete-book';
import { closeOpenSwipeRow } from '@/shared/lib';
import { AppText, SPACING, SwipeableRow } from '@/shared/ui';

import { type ShelfRow, shelfRows } from '../lib/shelf-rows';

type Props = {
  books: readonly Book[];
  refreshing: boolean;
  onRefresh: () => void;
  seriesLabels: Readonly<Record<string, string>>;
  header: ReactNode;
  shelfAction: ReactNode;
};

function rowKey(row: ShelfRow): string {
  return row.id;
}

function rowType(row: ShelfRow): string {
  return row.kind;
}

export function BookList({
  books,
  refreshing,
  onRefresh,
  seriesLabels,
  header,
  shelfAction,
}: Props) {
  const router = useRouter();
  const deleteBook = useDeleteBook();
  const rows = useMemo(() => shelfRows(books), [books]);
  const openBook = useCallback(
    (book: Book) => {
      if (isBookReadable(book.status)) {
        router.push(`/books/${book.id}/read`);
      }
    },
    [router],
  );
  const renderRow = useCallback(
    ({ item }: { item: ShelfRow }) => {
      if (item.kind === 'section') {
        return (
          <View style={styles.section}>
            <AppText variant="title">{item.title}</AppText>
            {item.withAction ? shelfAction : null}
          </View>
        );
      }
      if (item.kind === 'empty') {
        return (
          <AppText tone="muted">
            На полке пока пусто. Добавьте книгу в формате EPUB, FB2 или TXT до 10 МБ.
          </AppText>
        );
      }
      const { book } = item;
      const card = <BookCard book={book} onPress={openBook} seriesLabel={seriesLabels[book.id]} />;
      return (
        <View style={styles.item}>
          {book.is_demo ? (
            card
          ) : (
            <SwipeableRow
              rowId={book.id}
              actionLabel="Удалить"
              actionAccessibilityLabel={`Удалить книгу «${book.title}»`}
              onAction={() => {
                deleteBook({ id: book.id, name: book.title });
              }}
            >
              {card}
            </SwipeableRow>
          )}
        </View>
      );
    },
    [openBook, deleteBook, seriesLabels, shelfAction],
  );

  return (
    <FlashList
      showsVerticalScrollIndicator={false}
      data={rows}
      keyExtractor={rowKey}
      getItemType={rowType}
      renderItem={renderRow}
      ListHeaderComponent={<View style={styles.header}>{header}</View>}
      refreshing={refreshing}
      onRefresh={onRefresh}
      extraData={seriesLabels}
      onScrollBeginDrag={closeOpenSwipeRow}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: SPACING.md, paddingBottom: SPACING.md },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
  },
  item: { marginBottom: SPACING.sm },
});
