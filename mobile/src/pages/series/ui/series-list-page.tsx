import { useRouter } from 'expo-router';

import { useBooks } from '@/entities/book';
import { useSeriesList } from '@/entities/book-line';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { SeriesCard } from './series-card';

export function SeriesListPage() {
  const router = useRouter();
  const { data: series, error, refetch } = useSeriesList();
  const books = useBooks();

  if (series === undefined || books.data === undefined) {
    const failure = error ?? books.error;
    return failure ? (
      <ErrorState
        message={getErrorMessage(failure)}
        onRetry={() => {
          void refetch();
          void books.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  const createButton = (
    <Button
      label="Создать серию"
      variant={series.length === 0 ? 'primary' : 'secondary'}
      onPress={() => {
        router.push('/series/new');
      }}
    />
  );
  if (series.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="Серий пока нет"
          description="Объедини книги в серию, чтобы читать историю по порядку."
        />
        {createButton}
      </Screen>
    );
  }
  return (
    <Screen scrollable>
      <AppText variant="heading">Твои серии</AppText>
      <AppText variant="caption" tone="muted">
        Истории по порядку — от первого тома.
      </AppText>
      {series.map((item) => (
        <SeriesCard
          key={item.id}
          series={item}
          books={books.data}
          onContinue={(bookId) => {
            router.push(`/books/${bookId}/read`);
          }}
          onEdit={(seriesId) => {
            router.push(`/series/${seriesId}`);
          }}
        />
      ))}
      <Card>
        <AppText variant="title">Вопросы по всей истории</AppText>
        <AppText tone="muted">
          Предыдущие тома учитываются целиком. Текущий — до места чтения; следующие исключены.
        </AppText>
      </Card>
      {createButton}
    </Screen>
  );
}
