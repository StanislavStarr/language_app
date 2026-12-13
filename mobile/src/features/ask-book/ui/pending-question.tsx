import { StyleSheet, View } from 'react-native';

import { Feedback, SPACING } from '@/shared/ui';

import { QuestionBubble } from './question-bubble';

type Props = {
  question: string;
};

export function PendingQuestion({ question }: Props) {
  return (
    <View style={styles.card}>
      <QuestionBubble question={question} />
      <Feedback
        kind="loading"
        title="Ищем ответ в книге"
        message="Учитываем только прочитанный фрагмент."
      />
    </View>
  );
}

const styles = StyleSheet.create({ card: { gap: SPACING.sm } });
