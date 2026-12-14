import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  type AnswerStatus,
  DEFAULT_EXPLANATION,
  explainMistake,
  hintPattern,
  letterCount,
  MAX_ATTEMPTS,
  type StudyItem,
} from '@/entities/study-session';
import { AppText, Button, Card, PinnedLayout, SPACING, TextField } from '@/shared/ui';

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

const HINT_FROM_ATTEMPT = MAX_ATTEMPTS - 1;

const INSTRUCTION: Record<Props['stage'], string> = {
  sentence: 'Впиши слово, которое подходит в пропуск.',
  definition: 'Прочитай определение и впиши английское слово.',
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
  const [submitted, setSubmitted] = useState('');
  const [translationShown, setTranslationShown] = useState(false);
  const answering = status === 'answering';
  const failedBefore = answering && attempts > 0;
  const explanation =
    failedBefore || status === 'revealed' ? explainMistake(expected, submitted) : null;
  const shownExplanation = failedBefore ? (explanation ?? DEFAULT_EXPLANATION) : explanation;
  const hinted = failedBefore && attempts >= HINT_FROM_ATTEMPT;
  const blank = answer.trim() === '';

  const submit = () => {
    if (answering && !blank) {
      setSubmitted(answer);
      onSubmit(answer);
    }
  };

  const content = (
    <>
      <AppText variant="caption" tone="primary">
        {INSTRUCTION[stage]}
      </AppText>
      <AppText variant="heading">{promptFor(stage, word)}</AppText>
      {translationShown ? (
        <AppText tone="muted">{`Перевод: ${word.translation}`}</AppText>
      ) : (
        <Button
          label="Показать перевод"
          variant="link"
          onPress={() => {
            setTranslationShown(true);
          }}
        />
      )}
      <TextField
        label="Твой ответ"
        value={answer}
        onChangeText={setAnswer}
        needsReview={failedBefore}
        autoFocus
        plainInput
        onSubmitEditing={submit}
      />
      <View accessibilityLiveRegion="polite" style={styles.feedback}>
        {failedBefore && shownExplanation ? (
          <Card tone="warning">
            <AppText variant="title">{shownExplanation.title}</AppText>
            <AppText tone="muted">{shownExplanation.body}</AppText>
            <AppText variant="caption" tone="amber">
              {`Попытка ${String(attempts)} · осталось ${String(attemptsLeft)}`}
            </AppText>
            {hinted ? (
              <AppText variant="title" tone="amber">
                {`${String(letterCount(expected))} букв · ${hintPattern(expected)}`}
              </AppText>
            ) : null}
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
            {explanation ? <AppText variant="title">{explanation.title}</AppText> : null}
            <AppText variant="title" tone="amber">{`Правильный ответ: ${expected}`}</AppText>
          </Card>
        ) : null}
      </View>
    </>
  );
  const actions = answering ? (
    <Button
      label={failedBefore ? 'Исправить ответ' : 'Проверить'}
      disabled={blank}
      onPress={submit}
    />
  ) : (
    <Button label="Дальше" onPress={onNext} />
  );

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  feedback: { gap: SPACING.sm },
});
