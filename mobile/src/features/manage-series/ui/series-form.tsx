import { StyleSheet, View } from 'react-native';

import { BookCover } from '@/entities/book';
import { AppText, Button, Card, FormError, SPACING, SwipeableRow, TextField } from '@/shared/ui';

import { MAX_BOOKS_PER_SERIES, SERIES_TITLE_MAX_LENGTH } from '../config/limits';
import type { SeriesDraft } from '../model/use-series-draft';

export type EditorBook = {
  id: string;
  title: string;
  author: string | null;
  has_cover: boolean;
};

type Props = {
  draft: SeriesDraft;
  books: readonly EditorBook[];
  existing: boolean;
  error: string | null;
  onAddBook: () => void;
};

export function SeriesForm({ draft, books, existing, error, onAddBook }: Props) {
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
      <AppText variant="caption" tone="muted">
        Вопросы учитывают предыдущие тома целиком. Проверь порядок книг.
      </AppText>
      {count === 0 ? <AppText tone="muted">Добавьте хотя бы одну книгу.</AppText> : null}
      {draft.bookIds.map((id, index) => {
        const book = bookOf(id);
        const title = book?.title ?? '';
        return (
          <View key={id} style={styles.volume}>
            <SwipeableRow
              rowId={id}
              actionLabel="Удалить"
              actionAccessibilityLabel={`Убрать: ${title}`}
              onAction={() => {
                draft.remove(id);
              }}
            >
              <Card>
                <View style={styles.volumeContent}>
                  <BookCover title={title} compact coverOf={book} />
                  <View style={styles.volumeText}>
                    <AppText variant="button">{`${String(index + 1)} · ${title}`}</AppText>
                    {book?.author ? (
                      <AppText variant="caption" tone="muted">
                        {book.author}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </Card>
            </SwipeableRow>
            <View style={styles.order}>
              <View style={styles.orderButton}>
                <Button
                  label="Вверх"
                  accessibilityLabel={`Выше: ${title}`}
                  variant="secondary"
                  disabled={index === 0}
                  onPress={() => {
                    draft.moveUp(index);
                  }}
                />
              </View>
              <View style={styles.orderButton}>
                <Button
                  label="Вниз"
                  accessibilityLabel={`Ниже: ${title}`}
                  variant="secondary"
                  disabled={index === count - 1}
                  onPress={() => {
                    draft.moveDown(index);
                  }}
                />
              </View>
            </View>
          </View>
        );
      })}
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
          Книга остаётся в библиотеке
        </AppText>
      ) : null}
      {error ? <FormError message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.sm },
  field: { gap: SPACING.xs },
  volume: { gap: SPACING.sm },
  volumeContent: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  volumeText: { flex: 1, gap: SPACING.xs },
  order: { flexDirection: 'row', gap: SPACING.sm },
  orderButton: { flex: 1 },
});
