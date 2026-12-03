import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

import { isBookProcessing } from '../lib/book-status';
import { bookSummary } from '../lib/book-summary';
import type { Book } from '../model/types';

const DELETE_HINT = 'Долгое нажатие — удалить книгу';

type Props = {
  book: Book;
  onPress: (book: Book) => void;
  onLongPress: (book: Book) => void;
  seriesLabel?: string;
};

export function BookCard({ book, onPress, onLongPress, seriesLabel }: Props) {
  const { colors, radii, spacing } = useTheme();
  const summary = bookSummary(book);
  const details = [
    book.author,
    book.format.toUpperCase(),
    book.is_demo ? 'Демо' : null,
    seriesLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${book.title}. ${summary}`}
      accessibilityHint={book.is_demo ? undefined : DELETE_HINT}
      accessibilityState={{ busy: isBookProcessing(book.status) }}
      onPress={() => {
        onPress(book);
      }}
      onLongPress={() => {
        onLongPress(book);
      }}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
          marginBottom: spacing.sm,
          padding: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <View>
        <AppText>{book.title}</AppText>
        <AppText variant="caption" tone="muted">
          {details}
        </AppText>
      </View>
      <AppText variant="caption" tone={book.status === 'failed' ? 'danger' : 'muted'}>
        {summary}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: BORDER_WIDTH, minHeight: MIN_TOUCH_TARGET },
});
