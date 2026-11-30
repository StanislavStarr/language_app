import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AnswerStatus, StudyItem } from '@/entities/study-session';
import { AppText, Button, SPACING, TextField } from '@/shared/ui';

type Props = {
  stage: 'sentence' | 'definition';
  word: StudyItem;
  status: AnswerStatus;
  attemptsLeft: number;
  attempts: number;
  expected: string;
  onSubmit: (answer: string) => void;
  onNext: () => void;
};

function promptFor(stage: Props['stage'], word: StudyItem): string {
  if (stage === 'sentence') {
    return word.sentence?.text ?? '';
  }
  return word.definition ?? '';
}

export function StudyAnswer({
  stage,
  word,
  status,
  attemptsLeft,
  attempts,
  expected,
  onSubmit,
  onNext,
}: Props) {
  const [answer, setAnswer] = useState('');
  const answering = status === 'answering';
  const failedBefore = answering && attempts > 0;

  return (
    <View style={styles.container}>
      <AppText tone="muted">
        {stage === 'sentence' ? 'Вставьте пропущенное слово' : 'Напишите слово по определению'}
      </AppText>
      <AppText variant="title">{promptFor(stage, word)}</AppText>
      <AppText tone="muted">{`Перевод: ${word.translation}`}</AppText>
      <TextField
        label="Ваш ответ"
        value={answer}
        onChangeText={setAnswer}
        autoFocus
        plainInput
        onSubmitEditing={() => {
          if (answering) {
            onSubmit(answer);
          }
        }}
      />
      <View accessibilityLiveRegion="polite">
        {failedBefore ? (
          <AppText tone="danger">{`Неверно. Осталось попыток: ${String(attemptsLeft)}`}</AppText>
        ) : null}
        {status === 'correct' ? <AppText>Верно</AppText> : null}
        {status === 'revealed' ? (
          <AppText tone="danger">{`Правильный ответ: ${expected}`}</AppText>
        ) : null}
      </View>
      {answering ? (
        <Button
          label="Проверить"
          onPress={() => {
            onSubmit(answer);
          }}
        />
      ) : (
        <Button label="Дальше" onPress={onNext} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ container: { gap: SPACING.md } });
