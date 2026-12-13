import { StyleSheet, View } from 'react-native';

import { AppText, Card, SPACING } from '@/shared/ui';

import { splitAnswer } from '../lib/split-answer';
import type { BookQuestion } from '../model/types';
import { CitationChip } from './citation-chip';
import { QuestionBubble } from './question-bubble';

type Props = {
  item: BookQuestion;
  bookId: string;
  onOpenCitation: (bookId: string, paragraphPosition: number) => void;
};

export function QuestionCard({ item, bookId, onOpenCitation }: Props) {
  const { lead, rest } = splitAnswer(item.answer);

  return (
    <View style={styles.card}>
      <QuestionBubble question={item.question} />
      <Card>
        <View style={styles.answer}>
          {item.found_in_text ? null : (
            <AppText variant="caption" tone="muted">
              В прочитанной части ответа нет
            </AppText>
          )}
          {rest === '' ? (
            <AppText tone={item.found_in_text ? 'default' : 'muted'}>{lead}</AppText>
          ) : (
            <>
              <AppText variant="title">{lead}</AppText>
              <AppText>{rest}</AppText>
            </>
          )}
          {item.citations.map((citation, index) => (
            <CitationChip
              key={citation.chunk_id}
              citation={citation}
              bookId={bookId}
              index={index}
              onOpen={onOpenCitation}
            />
          ))}
        </View>
      </Card>
      {item.found_in_text ? (
        <AppText variant="caption" tone="muted">
          Ответ основан на прочитанном тексте.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.sm },
  answer: { gap: SPACING.sm },
});
