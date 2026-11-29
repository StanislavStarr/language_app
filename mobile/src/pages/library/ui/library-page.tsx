import { useBooks } from '@/entities/book';
import { UploadBookButton } from '@/features/upload-book';
import { getErrorMessage } from '@/shared/api';
import { AppText, EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { BookList } from './book-list';

export function LibraryPage() {
  const { data: books, isPending, error, refetch, isRefetching } = useBooks();

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (books === undefined) {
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
    <Screen>
      <AppText variant="title">Библиотека</AppText>
      <UploadBookButton />
      {books.length === 0 ? (
        <EmptyState
          title="Библиотека пуста"
          description="Добавьте книгу в формате EPUB, FB2 или TXT до 10 МБ."
        />
      ) : (
        <BookList
          books={books}
          refreshing={isRefetching}
          onRefresh={() => {
            void refetch();
          }}
        />
      )}
    </Screen>
  );
}
