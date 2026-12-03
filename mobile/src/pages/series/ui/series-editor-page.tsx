import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { useBooks } from '@/entities/book';
import { seriesOfBook, useSeriesList } from '@/entities/book-line';
import {
  confirmDeleteSeries,
  SeriesEditor,
  useDeleteSeries,
  useSaveSeries,
} from '@/features/manage-series';
import { getErrorMessage } from '@/shared/api';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

const NEW_SERIES = 'new';

type Props = {
  seriesId: string;
};

export function SeriesEditorPage({ seriesId }: Props) {
  const router = useRouter();
  const books = useBooks();
  const seriesList = useSeriesList();
  const editedId = seriesId === NEW_SERIES ? null : seriesId;
  const save = useSaveSeries(editedId);
  const remove = useDeleteSeries(seriesId);

  if (books.data === undefined || seriesList.data === undefined) {
    const error = books.error ?? seriesList.error;
    return error ? (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void books.refetch();
          void seriesList.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  const edited = seriesList.data.find((series) => series.id === editedId);
  if (editedId !== null && edited === undefined) {
    return <EmptyState title="Серия не найдена" description="Возможно, она уже удалена." />;
  }
  const otherSeries = seriesList.data.filter((series) => series.id !== editedId);
  const candidates = books.data.filter(
    (book) =>
      (book.status === 'ready' || book.status === 'indexing') &&
      seriesOfBook(otherSeries, book.id) === null,
  );
  if (save.isSuccess || remove.isSuccess) {
    return null;
  }
  const error = save.error ?? remove.error;

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <SeriesEditor
          initialTitle={edited?.title ?? ''}
          initialBookIds={edited?.books.map((book) => book.id) ?? []}
          members={edited?.books.map((book) => ({ id: book.id, title: book.title })) ?? []}
          addable={candidates.map((book) => ({ id: book.id, title: book.title }))}
          deleting={remove.isPending}
          saving={save.isPending}
          error={error ? getErrorMessage(error) : null}
          onSave={(title, bookIds) => {
            save.mutate({ title, bookIds }, { onSuccess: () => router.back() });
          }}
          onDelete={
            edited === undefined
              ? undefined
              : () => {
                  confirmDeleteSeries(edited.title, () => {
                    remove.mutate(undefined, { onSuccess: () => router.back() });
                  });
                }
          }
        />
      </ScrollView>
    </Screen>
  );
}
