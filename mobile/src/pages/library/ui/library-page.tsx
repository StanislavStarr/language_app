import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { useBooks } from '@/entities/book';
import { seriesLabels, useSeriesList } from '@/entities/book-line';
import { LevelChip } from '@/entities/user';
import { UploadBookButton } from '@/features/upload-book';
import { getErrorMessage } from '@/shared/api';
import { useWithoutHidden } from '@/shared/lib';
import { Button, EmptyState, ErrorState, LoadingState, Screen, ScreenHeader } from '@/shared/ui';

import { BookList } from './book-list';

export function LibraryPage() {
  const router = useRouter();
  const { data: books, isPending, error, refetch, isRefetching } = useBooks();
  const series = useSeriesList();
  const visibleBooks = useWithoutHidden(books ?? []);
  const labels = useMemo(() => seriesLabels(series.data ?? []), [series.data]);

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
      <ScreenHeader title="Библиотека" right={<LevelChip />} />
      <UploadBookButton />
      <Button
        label="Серии"
        variant="secondary"
        onPress={() => {
          router.push('/series');
        }}
      />
      {visibleBooks.length === 0 ? (
        <EmptyState
          title="Библиотека пуста"
          description="Добавьте книгу в формате EPUB, FB2 или TXT до 10 МБ."
        />
      ) : (
        <BookList
          books={visibleBooks}
          seriesLabels={labels}
          refreshing={isRefetching}
          onRefresh={() => {
            void refetch();
          }}
        />
      )}
    </Screen>
  );
}
