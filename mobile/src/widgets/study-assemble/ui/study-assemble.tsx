import { useReducer } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  type AnswerStatus,
  assemblyAnswer,
  assemblyIsComplete,
  assemblyReducer,
  charAt,
  createAssembly,
  parseCells,
  placedLetterIds,
  type StudyItem,
} from '@/entities/study-session';
import { AppText, Button, Card, PinnedLayout, SPACING } from '@/shared/ui';

import { AssembleCell, type AssembleCellTone, AssembleFixedCell } from './assemble-cell';
import { AssembleLetter, AssembleLetterSlot } from './assemble-letter';

type Props = {
  word: StudyItem;
  status: AnswerStatus;
  attempts: number;
  attemptsLeft: number;
  onSubmit: (answer: string) => void;
  onNext: () => void;
};

export function StudyAssemble({ word, status, attempts, attemptsLeft, onSubmit, onNext }: Props) {
  const [state, dispatch] = useReducer(assemblyReducer, undefined, () =>
    createAssembly(word.text, word.id),
  );
  const answering = status === 'answering';
  const failed = answering && attempts > 0;
  const complete = assemblyIsComplete(state);
  const placed = placedLetterIds(state);
  const letterCells = state.cells.filter((cell) => cell.kind === 'letter');
  const filled = letterCells.filter((cell) => cell.letterId !== null).length;

  const submit = () => {
    if (answering && complete) {
      onSubmit(assemblyAnswer(state));
      dispatch({ type: 'markWrong' });
    }
  };
  const toneOf = (index: number, char: string): AssembleCellTone => {
    if (!answering) {
      return 'solved';
    }
    if (state.wrongCells.includes(index)) {
      return 'wrong';
    }
    return char === '' ? 'empty' : 'filled';
  };

  const content = (
    <>
      <AppText variant="caption" tone="primary">
        Собери английское слово из букв.
      </AppText>
      <AppText variant="heading">{word.translation}</AppText>
      <View style={styles.row} accessibilityLabel="Ответ">
        {(answering ? state.cells : parseCells(word.text)).map((cell, index) => {
          const key = `${String(index)}:${cell.kind}`;
          if (cell.kind === 'fixed') {
            return <AssembleFixedCell key={key} char={cell.char} />;
          }
          const char = answering ? charAt(state, cell) : cell.expected;
          return (
            <AssembleCell
              key={key}
              char={char}
              tone={toneOf(index, char)}
              position={index + 1}
              onPress={
                answering
                  ? () => {
                      dispatch({ type: 'remove', cellIndex: index });
                    }
                  : undefined
              }
            />
          );
        })}
      </View>
      {answering ? (
        <>
          <View accessibilityLiveRegion="polite">
            <AppText variant="caption" tone="muted">
              {`Заполнено ${String(filled)} из ${String(letterCells.length)}`}
            </AppText>
          </View>
          <View style={styles.row}>
            {state.letters.map((letter) =>
              placed.has(letter.id) ? (
                <AssembleLetterSlot key={letter.id} />
              ) : (
                <AssembleLetter
                  key={letter.id}
                  char={letter.char}
                  onPress={() => {
                    dispatch({ type: 'place', letterId: letter.id });
                  }}
                />
              ),
            )}
          </View>
        </>
      ) : null}
      <View accessibilityLiveRegion="polite" style={styles.feedback}>
        {failed ? (
          <Card tone="warning">
            <AppText variant="title">Есть ошибки</AppText>
            <AppText tone="muted">
              {state.wrongCells.length > 0
                ? 'Верни неверные буквы в набор и поставь другие.'
                : 'Собери слово заново и проверь ещё раз.'}
            </AppText>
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
            <AppText variant="title" tone="amber">{`Правильный ответ: ${word.text}`}</AppText>
          </Card>
        ) : null}
      </View>
    </>
  );
  const actions = answering ? (
    <Button label="Проверить" disabled={!complete} onPress={submit} />
  ) : (
    <Button label="Дальше" onPress={onNext} />
  );

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  feedback: { gap: SPACING.sm },
});
