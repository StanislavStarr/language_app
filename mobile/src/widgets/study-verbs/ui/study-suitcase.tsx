import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  type AnswerStatus,
  checkSuitcaseAnswers,
  type StudyVerb,
  type SuitcaseRound,
} from '@/entities/study-session';
import { AppText, Button, Card, OptionList, PinnedLayout, SPACING } from '@/shared/ui';

import { VerbForms } from './verb-forms';

type Props = {
  verb: StudyVerb;
  round: SuitcaseRound;
  status: AnswerStatus;
  attempts: number;
  attemptsLeft: number;
  onSubmit: (answers: readonly string[]) => void;
  onReveal: () => void;
  onNext: () => void;
};

export function StudySuitcase({
  verb,
  round,
  status,
  attempts,
  attemptsLeft,
  onSubmit,
  onReveal,
  onNext,
}: Props) {
  const [picks, setPicks] = useState<readonly (string | null)[]>(() =>
    round.fields.map(() => null),
  );
  const [submitted, setSubmitted] = useState<readonly string[]>([]);
  const answering = status === 'answering';
  const failed = answering && attempts > 0;
  const complete = picks.every((pick) => pick !== null);
  const verdicts = checkSuitcaseAnswers(round, submitted);

  const pick = (position: number, value: string) => {
    setPicks((current) => current.map((item, index) => (index === position ? value : item)));
  };
  const submit = () => {
    if (!answering || !complete) {
      return;
    }
    const answers = picks.map((item) => item ?? '');
    setSubmitted(answers);
    onSubmit(answers);
  };

  const content = (
    <>
      <AppText variant="heading">Код чемодана</AppText>
      {answering ? (
        <>
          <AppText tone="muted">{verb.translation}</AppText>
          <Card tone="accent">
            <AppText variant="label" tone="muted">
              {round.shown.label}
            </AppText>
            <AppText variant="heading">{round.shown.form}</AppText>
          </Card>
          <AppText variant="caption" tone="primary">
            Выбери верную форму в каждой паре.
          </AppText>
          {round.fields.map((field, position) => (
            <OptionList
              key={field.key}
              title={
                failed && verdicts[position] === false ? `${field.label} · не то` : field.label
              }
              options={field.options.map((option) => ({ value: option, label: option }))}
              value={picks[position] ?? null}
              onChange={(value) => {
                pick(position, value);
              }}
            />
          ))}
        </>
      ) : (
        <VerbForms verb={verb} />
      )}
      <View accessibilityLiveRegion="polite" style={styles.feedback}>
        {failed ? (
          <Card tone="warning">
            <AppText variant="title">Проверь формы</AppText>
            <AppText tone="muted">Исправь отмеченную пару.</AppText>
            <AppText variant="caption" tone="amber">
              {`Попытка ${String(attempts)} · осталось ${String(attemptsLeft)}`}
            </AppText>
          </Card>
        ) : null}
        {status === 'correct' ? (
          <Card tone="success">
            <AppText variant="title" tone="green">
              Верно
            </AppText>
          </Card>
        ) : null}
        {status === 'revealed' ? (
          <Card tone="warning">
            <AppText variant="title" tone="amber">
              Правильные формы
            </AppText>
          </Card>
        ) : null}
      </View>
    </>
  );
  const actions = answering ? (
    <View style={styles.actions}>
      <Button label="Проверить" disabled={!complete} onPress={submit} />
      <Button label="Показать ответ" variant="link" onPress={onReveal} />
    </View>
  ) : (
    <Button label="Дальше" onPress={onNext} />
  );

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  feedback: { gap: SPACING.sm },
  actions: { gap: SPACING.sm },
});
