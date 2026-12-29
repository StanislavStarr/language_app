import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  type AnswerStatus,
  checkSuitcaseAnswers,
  type StudyVerb,
  type SuitcaseRound,
} from '@/entities/study-session';
import { AppText, Button, Card, PinnedLayout, SPACING } from '@/shared/ui';

import { SuitcaseGrid } from './suitcase-grid';
import type { SuitcaseOptionState } from './suitcase-option';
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

  const stateOf = (position: number, option: string): SuitcaseOptionState => {
    const field = round.fields[position];
    if (field === undefined) {
      return 'idle';
    }
    if (!answering) {
      return option === field.correct ? 'correct' : picks[position] === option ? 'wrong' : 'idle';
    }
    return failed && picks[position] === option && verdicts[position] === false ? 'wrong' : 'idle';
  };

  const content = (
    <>
      <AppText variant="heading">Код чемодана</AppText>
      <AppText tone="muted">{`${verb.translation}. Подбери недостающие формы глагола ${verb.base}.`}</AppText>
      <SuitcaseGrid
        round={round}
        picks={picks}
        locked={!answering}
        stateOf={stateOf}
        onPick={pick}
      />
      <View accessibilityLiveRegion="polite" style={styles.feedback}>
        {failed ? (
          <Card tone="warning">
            <AppText variant="title">Проверь формы</AppText>
            <AppText tone="muted">Исправь отмеченную форму.</AppText>
            <AppText variant="caption" tone="amber">
              {`Попытка ${String(attempts)} · осталось ${String(attemptsLeft)}`}
            </AppText>
          </Card>
        ) : null}
        {status === 'correct' ? (
          <Card tone="success">
            <AppText variant="title" tone="green">
              {`Верно! ${verb.base} → ${verb.past_simple} → ${verb.past_participle}`}
            </AppText>
          </Card>
        ) : null}
        {status === 'revealed' ? (
          <Card tone="warning">
            <AppText variant="title" tone="amber">
              {`Правильные формы: ${verb.base} → ${verb.past_simple} → ${verb.past_participle}`}
            </AppText>
          </Card>
        ) : null}
      </View>
      {answering ? null : <VerbForms verb={verb} />}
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
