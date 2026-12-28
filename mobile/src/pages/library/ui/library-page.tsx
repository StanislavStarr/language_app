import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Book, pickContinueBook, useBooks } from '@/entities/book';
import { seriesLabels, useSeriesList } from '@/entities/book-line';
import { LevelChip } from '@/entities/user';
import { UploadBookButton } from '@/features/upload-book';
import { getErrorMessage } from '@/shared/api';
import { useWithoutHidden } from '@/shared/lib';
import {
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  SPACING,
} from '@/shared/ui';

import { usePullToRefresh } from '../model/use-pull-to-refresh';
import { BookList } from './book-list';
import { ContinueReadingCard } from './continue-reading-card';

const HEADER_RIGHT = <LevelChip />;
const SHELF_ACTION = <UploadBookButton />;

export function LibraryPage() {
  const router = useRouter();
  const { data: books, isPending, error, refetch } = useBooks();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  const series = useSeriesList();
  const visibleBooks = useWithoutHidden(books ?? []);
  const labels = useMemo(() => seriesLabels(series.data ?? []), [series.data]);
  const continueBook = useMemo(() => pickContinueBook(visibleBooks), [visibleBooks]);

  if (isPending && !error) {
    return (
      <Screen insideTabs>
        <ScreenHeader title="Библиотека" right={HEADER_RIGHT} />
        <LoadingState
          label="Загружаем библиотеку"
          message="Подожди немного — книги скоро появятся."
        />
      </Screen>
    );
  }
  if (books === undefined) {
    return (
      <Screen insideTabs>
        <ScreenHeader title="Библиотека" right={HEADER_RIGHT} />
        <ErrorState
          message={getErrorMessage(error)}
          onRetry={() => {
            void refetch();
          }}
        />
      </Screen>
    );
  }
  if (visibleBooks.length === 0) {
    return (
      <Screen insideTabs>
        <ScreenHeader title="Библиотека" right={HEADER_RIGHT} />
        <EmptyState
          title="Библиотека пуста"
          description="Добавьте книгу в формате EPUB, FB2 или TXT до 10 МБ."
        />
        <UploadBookButton />
      </Screen>
    );
  }
  const header = (
    <>
      <ScreenHeader title="Библиотека" right={HEADER_RIGHT} />
      {continueBook ? (
        <ContinueReadingCard
          book={continueBook}
          onContinue={(book: Book) => {
            router.push(`/books/${book.id}/read`);
          }}
        />
      ) : null}
      <View style={styles.chips}>
        <Chip label="Мои книги" selected />
        <Chip
          label="Серии"
          onPress={() => {
            router.push('/series');
          }}
        />
      </View>
    </>
  );

  return (
    <Screen insideTabs>
      <BookList
        books={visibleBooks}
        seriesLabels={labels}
        refreshing={refreshing}
        onRefresh={onRefresh}
        header={header}
        shelfAction={SHELF_ACTION}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: SPACING.sm },
});
