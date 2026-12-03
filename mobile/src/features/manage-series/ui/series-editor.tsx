import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  BORDER_WIDTH,
  Button,
  FormError,
  SPACING,
  TextField,
  useTheme,
} from '@/shared/ui';

import { MAX_BOOKS_PER_SERIES, SERIES_TITLE_MAX_LENGTH } from '../config/limits';
import { moveEarlier, moveLater, withBook, withoutBook } from '../lib/series-order';

export type EditorBook = {
  id: string;
  title: string;
};

type Props = {
  initialTitle: string;
  initialBookIds: readonly string[];
  members: readonly EditorBook[];
  addable: readonly EditorBook[];
  saving: boolean;
  deleting?: boolean;
  error: string | null;
  onSave: (title: string, bookIds: readonly string[]) => void;
  onDelete?: () => void;
};

export function SeriesEditor({
  initialTitle,
  initialBookIds,
  members,
  addable,
  saving,
  deleting = false,
  error,
  onSave,
  onDelete,
}: Props) {
  const { colors, radii } = useTheme();
  const [title, setTitle] = useState(initialTitle);
  const [bookIds, setBookIds] = useState<readonly string[]>(initialBookIds);
  const titleOf = (id: string) =>
    [...members, ...addable].find((book) => book.id === id)?.title ?? '';
  const available = addable.filter((book) => !bookIds.includes(book.id));
  const full = bookIds.length >= MAX_BOOKS_PER_SERIES;
  const ready = title.trim() !== '' && bookIds.length > 0;

  return (
    <View style={styles.editor}>
      <TextField
        label="Название серии"
        value={title}
        onChangeText={setTitle}
        maxLength={SERIES_TITLE_MAX_LENGTH}
      />
      <AppText variant="title">Тома по порядку</AppText>
      {bookIds.length === 0 ? (
        <AppText tone="muted">Добавьте хотя бы одну книгу из списка ниже.</AppText>
      ) : null}
      {bookIds.map((id, index) => (
        <View key={id} style={[styles.row, { borderColor: colors.border, borderRadius: radii.md }]}>
          <AppText>{`Том ${index + 1}: ${titleOf(id)}`}</AppText>
          <View style={styles.actions}>
            <Button
              label="Выше"
              accessibilityLabel={`Выше: ${titleOf(id)}`}
              variant="secondary"
              disabled={index === 0}
              onPress={() => {
                setBookIds(moveEarlier(bookIds, index));
              }}
            />
            <Button
              label="Ниже"
              accessibilityLabel={`Ниже: ${titleOf(id)}`}
              variant="secondary"
              disabled={index === bookIds.length - 1}
              onPress={() => {
                setBookIds(moveLater(bookIds, index));
              }}
            />
            <Button
              label="Убрать"
              accessibilityLabel={`Убрать: ${titleOf(id)}`}
              variant="secondary"
              onPress={() => {
                setBookIds(withoutBook(bookIds, id));
              }}
            />
          </View>
        </View>
      ))}
      <AppText variant="title">Добавить книгу</AppText>
      {full ? (
        <AppText tone="muted">{`В серии не больше ${MAX_BOOKS_PER_SERIES} книг.`}</AppText>
      ) : null}
      {available.length === 0 && !full ? (
        <AppText tone="muted">Нет книг, которые можно добавить.</AppText>
      ) : null}
      {(full ? [] : available).map((book) => (
        <Button
          key={book.id}
          label={`Добавить: ${book.title}`}
          variant="secondary"
          onPress={() => {
            setBookIds(withBook(bookIds, book.id));
          }}
        />
      ))}
      {error ? <FormError message={error} /> : null}
      <Button
        label="Сохранить"
        loading={saving}
        disabled={!ready}
        onPress={() => {
          onSave(title.trim(), bookIds);
        }}
      />
      {onDelete ? (
        <Button label="Удалить серию" variant="secondary" loading={deleting} onPress={onDelete} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: SPACING.sm },
  row: { borderWidth: BORDER_WIDTH, gap: SPACING.sm, padding: SPACING.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});
