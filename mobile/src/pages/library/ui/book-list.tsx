import { FlashList } from '@shopify/flash-list';
import { useCallback } from 'react';

import { type Book, BookCard } from '@/entities/book';
import { confirmDeleteBook, useDeleteBook } from '@/features/delete-book';
import { getErrorMessage } from '@/shared/api';
import { FormError } from '@/shared/ui';

type Props = {
  books: readonly Book[];
  refreshing: boolean;
  onRefresh: () => void;
};

function bookKey(book: Book): string {
  return book.id;
}

export function BookList({ books, refreshing, onRefresh }: Props) {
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
  const renderBook = useCallback(
    ({ item }: { item: Book }) => <BookCard book={item} onLongPress={askToDelete} />,
    [askToDelete],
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
      />
    </>
  );
}
