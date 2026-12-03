import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { type Book, BookCard, isBookReadable } from '@/entities/book';
import { confirmDeleteBook, useDeleteBook } from '@/features/delete-book';
import { getErrorMessage } from '@/shared/api';
import { FormError } from '@/shared/ui';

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
  const { mutate: deleteBook, error, isPending, reset } = useDeleteBook();
  const askToDelete = useCallback(
    (book: Book) => {
      if (!book.is_demo && !isPending) {
        reset();
        confirmDeleteBook(book.title, () => {
          deleteBook(book.id);
        });
      }
    },
    [deleteBook, isPending, reset],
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
    <>
      {error ? <FormError message={getErrorMessage(error)} /> : null}
      <FlashList
        data={books}
        keyExtractor={bookKey}
        renderItem={renderBook}
        refreshing={refreshing}
        onRefresh={onRefresh}
        extraData={seriesLabels}
      />
    </>
  );
}
