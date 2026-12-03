import { StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, SPACING, useTheme } from '@/shared/ui';

import type { BookQuestion } from '../model/types';
import { CitationChip } from './citation-chip';

type Props = {
  item: BookQuestion;
  bookId: string;
  onOpenCitation: (bookId: string, paragraphPosition: number) => void;
};

export function QuestionCard({ item, bookId, onOpenCitation }: Props) {
  const { colors, radii } = useTheme();

  return (
    <View style={styles.card}>
      <View style={[styles.question, { backgroundColor: colors.surface, borderRadius: radii.md }]}>
        <AppText>{item.question}</AppText>
      </View>
      <View style={[styles.answer, { borderColor: colors.border, borderRadius: radii.md }]}>
        {item.found_in_text ? null : (
          <AppText variant="caption" tone="muted">
            В прочитанной части ответа нет
          </AppText>
        )}
        <AppText tone={item.found_in_text ? 'default' : 'muted'}>{item.answer}</AppText>
        {item.citations.map((citation) => (
          <CitationChip
            key={citation.chunk_id}
            citation={citation}
            bookId={bookId}
            onOpen={onOpenCitation}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.sm },
  question: { alignSelf: 'flex-end', maxWidth: '85%', padding: SPACING.md },
  answer: { borderWidth: BORDER_WIDTH, gap: SPACING.sm, padding: SPACING.md },
});
