import { StyleSheet, View } from 'react-native';

import { type Book, BookCover } from '@/entities/book';
import { AppText, Button, Card, ProgressBar, SPACING } from '@/shared/ui';

const PERCENT = 100;

type Props = {
  book: Book;
  onContinue: (book: Book) => void;
};

export function ContinueReadingCard({ book, onContinue }: Props) {
  return (
    <Card tone="accent">
      <View style={styles.content}>
        <View style={styles.book}>
          <BookCover title={book.title} coverOf={book} />
          <View style={styles.details}>
            <AppText variant="caption" tone="primary">
              ПРОДОЛЖИТЬ
            </AppText>
            <AppText variant="title">{book.title}</AppText>
            {book.author ? (
              <AppText variant="caption" tone="muted">
                {book.author}
              </AppText>
            ) : null}
            <ProgressBar
              value={book.progress_percent / PERCENT}
              accessibilityLabel={`Прочитано ${String(book.progress_percent)}%`}
            />
            <AppText variant="caption" tone="muted">
              {`${String(book.progress_percent)}%`}
            </AppText>
          </View>
        </View>
        <Button
          label="Читать дальше"
          accessibilityLabel={`Читать дальше: ${book.title}`}
          onPress={() => {
            onContinue(book);
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.md },
  book: { flexDirection: 'row', gap: SPACING.md },
  details: { flex: 1, gap: SPACING.sm },
});
