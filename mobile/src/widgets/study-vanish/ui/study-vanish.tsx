import { StyleSheet, View } from 'react-native';

import {
  checkAnswer,
  type StudyItem,
  vanishAnswerIsCorrect,
  type VanishRound,
} from '@/entities/study-session';
import { AppText, Button, PinnedLayout, SPACING } from '@/shared/ui';

import { VanishCell, type VanishCellState } from './vanish-cell';
import { VanishOption, type VanishOptionVerdict } from './vanish-option';
import { VanishResult } from './vanish-result';

const COLUMNS = 2;

type Props = {
  words: readonly StudyItem[];
  round: VanishRound;
  onHide: () => void;
  onChoose: (answer: string) => void;
  onNext: () => void;
};

function rowsOf<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += COLUMNS) {
    rows.push(items.slice(start, start + COLUMNS));
  }
  return rows;
}

function cellState(round: VanishRound, wordId: string, correct: boolean): VanishCellState {
  if (wordId !== round.hiddenId || round.phase === 'memorize') {
    return 'shown';
  }
  if (round.phase === 'hidden') {
    return 'empty';
  }
  return correct ? 'revealed' : 'missed';
}

function verdictOf(round: VanishRound, option: string, expected: string): VanishOptionVerdict {
  if (round.phase !== 'answered') {
    return 'idle';
  }
  if (checkAnswer(expected, option)) {
    return 'correct';
  }
  return option === round.chosen ? 'wrong' : 'idle';
}

export function StudyVanish({ words, round, onHide, onChoose, onNext }: Props) {
  const byId = new Map(words.map((word) => [word.id, word]));
  const shown = round.shownIds.flatMap((id) => byId.get(id) ?? []);
  const hidden = byId.get(round.hiddenId);
  const correct = vanishAnswerIsCorrect(round, words);
  const title = round.phase === 'memorize' ? 'Запомни слова' : 'Что исчезло?';
  const caption =
    round.phase === 'memorize'
      ? 'Смотри сколько нужно, потом спрячь одно слово.'
      : 'Выбери перевод пропавшего слова.';

  const content = (
    <>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption" tone="primary">
        {caption}
      </AppText>
      <View style={styles.grid}>
        {rowsOf(shown).map((row) => (
          <View key={row.map((word) => word.id).join('|')} style={styles.row}>
            {row.map((word) => (
              <VanishCell
                key={word.id}
                label={word.text}
                state={cellState(round, word.id, correct)}
              />
            ))}
            {row.length < COLUMNS ? <View style={styles.spacer} /> : null}
          </View>
        ))}
      </View>
      {round.phase === 'memorize' || hidden === undefined ? null : (
        <View style={styles.options}>
          {round.options.map((option) => (
            <VanishOption
              key={option}
              label={option}
              verdict={verdictOf(round, option, hidden.translation)}
              disabled={round.phase === 'answered'}
              onPress={() => {
                onChoose(option);
              }}
            />
          ))}
        </View>
      )}
      {round.phase === 'answered' && hidden !== undefined ? (
        <VanishResult word={hidden} correct={correct} />
      ) : null}
    </>
  );
  const actions =
    round.phase === 'memorize' ? (
      <Button label="Спрятать слово" onPress={onHide} />
    ) : round.phase === 'answered' ? (
      <Button label="Дальше" onPress={onNext} />
    ) : null;

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  grid: { gap: SPACING.sm },
  row: { flexDirection: 'row', gap: SPACING.sm },
  spacer: { flex: 1 },
  options: { gap: SPACING.sm },
});
