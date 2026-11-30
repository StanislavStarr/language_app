import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AnswerStatus, StudyVerb, VerbStage } from '@/entities/study-session';
import { AppText, Button, SPACING, TextField } from '@/shared/ui';

type Props = {
  stage: Exclude<VerbStage, 'introduction'>;
  verb: StudyVerb;
  status: AnswerStatus;
  attempts: number;
  attemptsLeft: number;
  expected: readonly string[];
  onSubmit: (answers: readonly string[]) => void;
  onNext: () => void;
};

const FIELD_LABELS: Record<Props['stage'], readonly string[]> = {
  forms: ['Past Simple', 'Past Participle'],
  past_simple: ['Past Simple'],
};

function promptFor(stage: Props['stage'], base: string): string {
  return stage === 'forms' ? `${base} → ? → ?` : `Past Simple of ${base}`;
}

export function StudyVerbExercise({
  stage,
  verb,
  status,
  attempts,
  attemptsLeft,
  expected,
  onSubmit,
  onNext,
}: Props) {
  const labels = FIELD_LABELS[stage];
  const [answers, setAnswers] = useState<readonly string[]>(() => labels.map(() => ''));
  const answering = status === 'answering';

  const change = (position: number, text: string) => {
    setAnswers((current) => current.map((value, index) => (index === position ? text : value)));
  };

  return (
    <View style={styles.container}>
      <AppText variant="title">{promptFor(stage, verb.base)}</AppText>
      <AppText tone="muted">{`Перевод: ${verb.translation}`}</AppText>
      {labels.map((label, position) => (
        <TextField
          key={label}
          label={label}
          value={answers[position] ?? ''}
          onChangeText={(text) => {
            change(position, text);
          }}
          autoFocus={position === 0}
          plainInput
        />
      ))}
      <View accessibilityLiveRegion="polite">
        {answering && attempts > 0 ? (
          <AppText tone="danger">{`Неверно. Осталось попыток: ${String(attemptsLeft)}`}</AppText>
        ) : null}
        {status === 'correct' ? <AppText>Верно</AppText> : null}
        {status === 'revealed' ? (
          <AppText tone="danger">{`Правильный ответ: ${expected.join(' — ')}`}</AppText>
        ) : null}
      </View>
      {answering ? (
        <Button
          label="Проверить"
          onPress={() => {
            onSubmit(answers);
          }}
        />
      ) : (
        <Button label="Дальше" onPress={onNext} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ container: { gap: SPACING.md } });
