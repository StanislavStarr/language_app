import { StyleSheet, View } from 'react-native';

import { AppText, Button, FormError, type Scroller, SPACING, TextField } from '@/shared/ui';

import { MAX_BOOKS_PER_SERIES, SERIES_TITLE_MAX_LENGTH } from '../config/limits';
import { useDragReorder } from '../model/use-drag-reorder';
import type { SeriesDraft } from '../model/use-series-draft';
import { type EditorBook, VolumeRow } from './volume-row';

type Props = {
  draft: SeriesDraft;
  books: readonly EditorBook[];
  existing: boolean;
  error: string | null;
  onAddBook: () => void;
  scroller: Scroller;
};

export function SeriesForm({ draft, books, existing, error, onAddBook, scroller }: Props) {
  const drag = useDragReorder({ ids: draft.bookIds, onMove: draft.move, scroller });
  const bookOf = (id: string) => books.find((book) => book.id === id);
  const count = draft.bookIds.length;

  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <TextField
          label="Название серии"
          value={draft.title}
          onChangeText={draft.setTitle}
          maxLength={SERIES_TITLE_MAX_LENGTH}
        />
        <AppText variant="caption" tone="muted">
          {`${String(draft.title.length)} / ${String(SERIES_TITLE_MAX_LENGTH)}`}
        </AppText>
      </View>
      <AppText variant="title">{`Порядок томов · ${String(count)} из ${String(MAX_BOOKS_PER_SERIES)}`}</AppText>
      {count === 0 ? <AppText tone="muted">Добавьте хотя бы одну книгу.</AppText> : null}
      {draft.bookIds.map((id, index) => (
        <VolumeRow
          key={id}
          id={id}
          index={index}
          count={count}
          book={bookOf(id)}
          drag={drag}
          onRemove={() => {
            draft.remove(id);
          }}
          onMoveUp={() => {
            draft.moveUp(index);
          }}
          onMoveDown={() => {
            draft.moveDown(index);
          }}
        />
      ))}
      <Button
        label="Добавить книгу"
        variant="secondary"
        disabled={draft.full}
        onPress={onAddBook}
      />
      {draft.full ? (
        <AppText
          variant="caption"
          tone="muted"
        >{`В серии не больше ${String(MAX_BOOKS_PER_SERIES)} книг`}</AppText>
      ) : null}
      {existing ? (
        <AppText variant="caption" tone="muted">
          При удалении книга остаётся в библиотеке
        </AppText>
      ) : null}
      {error ? <FormError message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.sm },
  field: { gap: SPACING.xs },
});
