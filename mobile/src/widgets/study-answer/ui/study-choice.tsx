import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type AnswerStatus, checkAnswer, type StudyItem } from '@/entities/study-session';
import {
  AppText,
  BORDER_WIDTH,
  Button,
  MIN_TOUCH_TARGET,
  PinnedLayout,
  SPACING,
  useTheme,
} from '@/shared/ui';

export const CORRECT_PAUSE_MS = 700;

type Props = {
  word: StudyItem;
  options: readonly string[];
  expected: string;
  status: AnswerStatus;
  onChoose: (answer: string) => void;
  onNext: () => void;
};

type Verdict = 'idle' | 'wrong' | 'correct';

export function StudyChoice({ word, options, expected, status, onChoose, onNext }: Props) {
  const { colors, radii, spacing } = useTheme();
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [translationShown, setTranslationShown] = useState(false);
  const finished = status === 'correct' || status === 'revealed';
  const latestNext = useRef(onNext);

  useEffect(() => {
    latestNext.current = onNext;
  });

  useEffect(() => {
    if (status !== 'correct') {
      return undefined;
    }
    const timer = setTimeout(() => {
      latestNext.current();
    }, CORRECT_PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [status]);

  const verdictOf = (option: string): Verdict => {
    if (finished && checkAnswer(expected, option)) {
      return 'correct';
    }
    return wrong.includes(option) ? 'wrong' : 'idle';
  };
  const choose = (option: string) => {
    if (finished || wrong.includes(option)) {
      return;
    }
    if (!checkAnswer(expected, option)) {
      setWrong((current) => [...current, option]);
    }
    onChoose(option);
  };

  const content = (
    <>
      <AppText variant="heading">{word.sentence?.text ?? ''}</AppText>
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
      <AppText variant="label" tone="muted">
        Выбери подходящее слово
      </AppText>
      <View style={styles.options}>
        {options.map((option) => {
          const verdict = verdictOf(option);
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityLabel={
                verdict === 'wrong'
                  ? `${option}, неверно`
                  : verdict === 'correct'
                    ? `${option}, верно`
                    : option
              }
              accessibilityState={{ disabled: verdict === 'wrong' || finished }}
              onPress={() => {
                choose(option);
              }}
              style={[
                styles.option,
                {
                  backgroundColor:
                    verdict === 'correct'
                      ? colors.greenSoft
                      : verdict === 'wrong'
                        ? colors.dangerSoft
                        : colors.surface,
                  borderColor:
                    verdict === 'correct'
                      ? colors.green
                      : verdict === 'wrong'
                        ? colors.danger
                        : colors.border,
                  borderRadius: radii.r16,
                  padding: spacing.md,
                },
              ]}
            >
              <AppText
                variant="title"
                tone={verdict === 'correct' ? 'green' : verdict === 'wrong' ? 'danger' : 'default'}
              >
                {option}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <View accessibilityLiveRegion="polite">
        {wrong.length > 0 && !finished ? (
          <AppText variant="caption" tone="danger">
            Не то слово. Попробуй ещё раз.
          </AppText>
        ) : null}
      </View>
    </>
  );
  const actions = status === 'revealed' ? <Button label="Дальше" onPress={onNext} /> : null;

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  options: { gap: SPACING.sm },
  option: { borderWidth: BORDER_WIDTH, minHeight: MIN_TOUCH_TARGET },
});
