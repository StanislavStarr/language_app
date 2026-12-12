import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { type Book, BookCard, isBookReadable } from '@/entities/book';
import { confirmDeleteBook, useDeleteBook } from '@/features/delete-book';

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
  const askToDelete = useCallback(
    (book: Book) => {
      if (!book.is_demo) {
        confirmDeleteBook(book.title, () => {
          deleteBook({ id: book.id, name: book.title });
        });
      }
    },
    [deleteBook],
  );
  const openBook = useCallback(
    (book: Book) => {
      if (isBookReadable(book.status)) {
        router.push(`/books/${book.id}/read`);
      }
    },
    [router],
  );
  const renderBook = useCallback(
    ({ item }: { item: Book }) => (
      <BookCard
        book={item}
        onPress={openBook}
        onLongPress={askToDelete}
        seriesLabel={seriesLabels[item.id]}
      />
    ),
    [openBook, askToDelete, seriesLabels],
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
