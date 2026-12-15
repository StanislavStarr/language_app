import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, useTheme } from '@/shared/ui';

import { isBookProcessing } from '../lib/book-status';
import { bookSummary } from '../lib/book-summary';
import type { Book } from '../model/types';
import { BookCover } from './book-cover';

const CARD_PADDING_VERTICAL = 10;

type Props = {
  book: Book;
  onPress: (book: Book) => void;
  seriesLabel?: string;
};

export function BookCard({ book, onPress, seriesLabel }: Props) {
  const { colors, radii, spacing } = useTheme();
  const summary = bookSummary(book);
  const failed = book.status === 'failed';
  const details = [book.author, book.is_demo ? 'Демо' : null, seriesLabel]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${book.title}. ${summary}`}
      accessibilityState={{ busy: isBookProcessing(book.status) }}
      onPress={() => {
        onPress(book);
      }}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.r16,
          paddingHorizontal: spacing.s12,
          paddingVertical: CARD_PADDING_VERTICAL,
          gap: spacing.md,
        },
      ]}
    >
      <BookCover title={book.title} coverOf={book} />
      <View style={[styles.details, { gap: spacing.sm }]}>
        <AppText variant="title">{book.title}</AppText>
        {details ? (
          <AppText variant="caption" tone="muted">
            {details}
          </AppText>
        ) : null}
        {failed ? (
          <View>
            <AppText variant="caption" tone="danger">
              Ошибка
            </AppText>
            <AppText variant="caption" tone="danger">
              {summary}
            </AppText>
          </View>
        ) : (
          <View style={[styles.status, { gap: spacing.sm }]}>
            {isBookProcessing(book.status) ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : null}
            <AppText variant="caption" tone="primary">
              {summary}
            </AppText>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: BORDER_WIDTH, flexDirection: 'row' },
  details: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center' },
});
