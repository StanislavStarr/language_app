import { useRef, useState } from 'react';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import {
  type AnswerStatus,
  checkVerbAnswers,
  explainVerbMistake,
  hasBlankAnswer,
  type StudyVerb,
  type VerbStage,
} from '@/entities/study-session';
import { AppText, Button, Card, PinnedLayout, SPACING, TextField } from '@/shared/ui';

type Props = {
  stage: Exclude<VerbStage, 'introduction' | 'suitcase'>;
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
  const [submitted, setSubmitted] = useState<readonly string[]>([]);
  const secondField = useRef<TextInputInstance>(null);
  const answering = status === 'answering';
  const failed = answering && attempts > 0;
  const blank = hasBlankAnswer(answers);

  const change = (position: number, text: string) => {
    setAnswers((current) => current.map((value, index) => (index === position ? text : value)));
  };
  const submit = () => {
    if (answering && !blank) {
      setSubmitted(answers);
      onSubmit(answers);
    }
  };
  const wrongAt = (position: number): boolean =>
    failed && !checkVerbAnswers([expected[position] ?? ''], [submitted[position] ?? '']);
  const explanation = failed
    ? submitted
        .map((answer, position) =>
          wrongAt(position) ? explainVerbMistake(expected[position] ?? '', answer) : null,
        )
        .find((item) => item !== null)
    : null;

  const content = (
    <View style={styles.content}>
      {answering ? (
        <AppText tone="muted">
          Заполни, затем проверь.
        </AppText>
      ) : null}
      <AppText tone="muted">{promptFor(stage, verb.base)}</AppText>
      <View style={styles.fields}>
        {labels.map((label, position) => (
          <View key={label} style={styles.field}>
            <TextField
              label={label}
              value={answers[position] ?? ''}
              onChangeText={(text) => {
                change(position, text);
              }}
              needsReview={wrongAt(position)}
              autoFocus={position === 0}
              plainInput
              inputRef={position === 1 ? secondField : undefined}
              returnKeyType={position < labels.length - 1 ? 'next' : 'done'}
              onSubmitEditing={() => {
                if (position < labels.length - 1) {
                  secondField.current?.focus();
                } else {
                  submit();
                }
              }}
            />
          </View>
        ))}
      </View>
      <View accessibilityLiveRegion="polite" style={styles.feedback}>
        {failed ? (
          <Card tone="warning">
            <AppText variant="title">{explanation?.title ?? 'Проверь формы'}</AppText>
            <AppText tone="muted">
              {explanation?.body ?? 'Верная форма сохранена, исправь отмеченную.'}
            </AppText>
            <AppText variant="caption" tone="amber">
              {`Попытка ${String(attempts)} · осталось ${String(attemptsLeft)}`}
            </AppText>
          </Card>
        ) : null}
        <AppText variant="heading">{verb.translation}</AppText>
        {status === 'correct' ? (
          <Card tone="success">
            <AppText variant="title" tone="green">
              Верно
            </AppText>
          </Card>
        ) : null}
        {status === 'revealed' ? (
          <Card tone="warning">
            <AppText
              variant="title"
              tone="amber"
            >{`Правильный ответ: ${expected.join(' — ')}`}</AppText>
          </Card>
        ) : null}
      </View>
    </View>
  );
  const actions = answering ? (
    <Button label="Проверить" disabled={blank} onPress={submit} />
  ) : (
    <Button label="Дальше" onPress={onNext} />
  );

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', gap: SPACING.s12 },
  field: { flex: 1 },
  feedback: { gap: SPACING.sm },
  content: { gap: SPACING.sm },
});
