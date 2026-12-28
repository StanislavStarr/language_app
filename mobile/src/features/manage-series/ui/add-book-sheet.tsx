import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BookCover } from '@/entities/book';
import {
  AppText,
  BORDER_WIDTH,
  Button,
  SPACING,
  useSheetBottomPadding,
  useTheme,
} from '@/shared/ui';

import type { EditorBook } from './volume-row';

const SHEET_MAX_HEIGHT = '85%';

type Props = {
  books: readonly EditorBook[];
  onPick: (bookId: string) => void;
  onClose: () => void;
};

export function AddBookSheet({ books, onPick, onClose }: Props) {
  const { colors, radii, spacing } = useTheme();
  const bottomPadding = useSheetBottomPadding(spacing.s20);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderTopLeftRadius: radii.r24,
              borderTopRightRadius: radii.r24,
              padding: spacing.s20,
              paddingBottom: bottomPadding,
              gap: spacing.md,
            },
          ]}
        >
          <AppText variant="heading">Добавить книгу</AppText>
          <AppText variant="title">Выбери книгу для серии</AppText>
          <AppText variant="caption" tone="muted">
            Книга появится в конце списка томов.
          </AppText>
          {books.length === 0 ? (
            <AppText tone="muted">
              Нет книг для добавления. Загрузите книгу и вернитесь сюда.
            </AppText>
          ) : (
            <ScrollView contentContainerStyle={styles.options} showsVerticalScrollIndicator={false}>
              {books.map((book) => (
                <Pressable
                  key={book.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Добавить: ${book.title}`}
                  onPress={() => {
                    onPick(book.id);
                  }}
                  style={[
                    styles.option,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radii.r16,
                      padding: spacing.s12,
                      gap: spacing.md,
                    },
                  ]}
                >
                  <BookCover title={book.title} compact coverOf={book} />
                  <View style={styles.optionText}>
                    <AppText variant="title">{book.title}</AppText>
                    {book.author ? (
                      <AppText variant="caption" tone="muted">
                        {book.author}
                      </AppText>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <Button label="Отмена" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: SHEET_MAX_HEIGHT },
  option: { flexDirection: 'row', alignItems: 'center', borderWidth: BORDER_WIDTH },
  options: { gap: SPACING.sm },
  optionText: { flex: 1, gap: SPACING.xs },
});
