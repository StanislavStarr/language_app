import { StyleSheet, View } from 'react-native';

import { type Book, BookCover } from '@/entities/book';
import type { Series } from '@/entities/book-line';
import { AppText, Button, Card, ProgressBar, SPACING } from '@/shared/ui';

import { seriesProgress } from '../lib/series-progress';

const COVERS_SHOWN = 3;
const PERCENT = 100;

type Props = {
  series: Series;
  books: readonly Book[];
  onContinue: (bookId: string) => void;
  onEdit: (seriesId: string) => void;
};

export function SeriesCard({ series, books, onContinue, onEdit }: Props) {
  const progress = seriesProgress(series, books);
  const current = progress.current;
  const status = `Том ${String(current?.volume ?? progress.total)} из ${String(progress.total)} · прочитано ${String(progress.percent)}%`;

  return (
    <Card tone="accent">
      <View style={styles.content}>
        <View style={styles.covers}>
          {series.books.slice(0, COVERS_SHOWN).map((volume) => (
            <BookCover
              key={volume.id}
              title={volume.title}
              coverOf={books.find((book) => book.id === volume.id)}
              highlighted={volume.id === current?.bookId}
            />
          ))}
        </View>
        <AppText variant="title">{series.title}</AppText>
        <AppText variant="caption" tone="muted">{`Томов: ${String(progress.total)}`}</AppText>
        <ProgressBar
          value={progress.percent / PERCENT}
          accessibilityLabel={`Прочитано ${String(progress.percent)}%`}
        />
        <AppText variant="caption" tone="primary">
          {status}
        </AppText>
        {current === null ? null : (
          <Button
            label={
              current.started ? `Продолжить том ${String(current.volume)}` : 'Продолжить первый том'
            }
            onPress={() => {
              onContinue(current.bookId);
            }}
          />
        )}
        <Button
          label="Изменить"
          accessibilityLabel={`Изменить: ${series.title}`}
          variant="link"
          onPress={() => {
            onEdit(series.id);
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.sm },
  covers: { flexDirection: 'row', gap: SPACING.s12 },
});
