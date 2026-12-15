import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Book, isBookReadable, useBooks } from '@/entities/book';
import { type Series, seriesOfBook, useSeriesList } from '@/entities/book-line';
import {
  AddBookSheet,
  DeleteSeriesDialog,
  type EditorBook,
  SeriesForm,
  useDeleteSeries,
  useSaveSeries,
  useSeriesDraft,
} from '@/features/manage-series';
import { getErrorMessage } from '@/shared/api';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SPACING,
  useScroller,
} from '@/shared/ui';

const NEW_SERIES = 'new';

type Props = {
  seriesId: string;
};

type ContentProps = {
  seriesId: string | null;
  edited: Series | undefined;
  books: readonly Book[];
  candidates: readonly Book[];
  onDone: () => void;
};

function toEditorBook(book: {
  id: string;
  title: string;
  author?: string | null;
  has_cover?: boolean;
}): EditorBook {
  return {
    id: book.id,
    title: book.title,
    author: book.author ?? null,
    has_cover: book.has_cover ?? false,
  };
}

function SeriesEditorContent({ seriesId, edited, books, candidates, onDone }: ContentProps) {
  const router = useRouter();
  const draft = useSeriesDraft(edited?.title ?? '', edited?.books.map((book) => book.id) ?? []);
  const save = useSaveSeries(seriesId);
  const remove = useDeleteSeries(seriesId ?? '');
  const [picking, setPicking] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const scroller = useScroller();

  const known = [...books, ...(edited?.books ?? [])].map(toEditorBook);
  const available = candidates.filter((book) => !draft.bookIds.includes(book.id)).map(toEditorBook);
  const error = save.error ?? remove.error;

  return (
    <Screen
      belowHeader
      scrollable
      scroller={scroller}
      footer={
        <View style={styles.footer}>
          <Button
            label={edited === undefined ? 'Создать серию' : 'Сохранить порядок'}
            loading={save.isPending}
            disabled={!draft.ready}
            onPress={() => {
              save.mutate(
                { title: draft.title.trim(), bookIds: draft.bookIds },
                {
                  onSuccess: () => {
                    onDone();
                    router.back();
                  },
                },
              );
            }}
          />
          {edited === undefined ? null : (
            <Button
              label="Удалить серию"
              variant="destructiveLink"
              onPress={() => {
                setConfirmingDelete(true);
              }}
            />
          )}
        </View>
      }
    >
      <SeriesForm
        draft={draft}
        books={known}
        existing={edited !== undefined}
        scroller={scroller}
        error={error ? getErrorMessage(error) : null}
        onAddBook={() => {
          setPicking(true);
        }}
      />
      {picking ? (
        <AddBookSheet
          books={available}
          onPick={(bookId) => {
            draft.add(bookId);
            setPicking(false);
          }}
          onClose={() => {
            setPicking(false);
          }}
        />
      ) : null}
      {confirmingDelete && edited !== undefined ? (
        <DeleteSeriesDialog
          title={edited.title}
          deleting={remove.isPending}
          onCancel={() => {
            setConfirmingDelete(false);
          }}
          onConfirm={() => {
            remove.mutate(undefined, {
              onSuccess: () => {
                onDone();
                router.back();
              },
              onSettled: () => {
                setConfirmingDelete(false);
              },
            });
          }}
        />
      ) : null}
    </Screen>
  );
}

export function SeriesEditorPage({ seriesId }: Props) {
  const books = useBooks();
  const seriesList = useSeriesList();
  const editedId = seriesId === NEW_SERIES ? null : seriesId;
  const [done, setDone] = useState(false);

  if (done) {
    return null;
  }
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
    (book) => isBookReadable(book.status) && seriesOfBook(otherSeries, book.id) === null,
  );

  return (
    <SeriesEditorContent
      key={seriesId}
      seriesId={editedId}
      edited={edited}
      books={books.data}
      candidates={candidates}
      onDone={() => {
        setDone(true);
      }}
    />
  );
}

const styles = StyleSheet.create({
  footer: { gap: SPACING.xs },
});
