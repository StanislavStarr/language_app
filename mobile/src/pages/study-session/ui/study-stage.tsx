import type { Dispatch } from 'react';

import {
  attemptsLeft,
  currentWord,
  expectedAnswer,
  matchingIsComplete,
  type StudyAction,
  type StudyState,
} from '@/entities/study-session';
import { StudyAnswer } from '@/widgets/study-answer';
import { StudyIntroduction } from '@/widgets/study-introduction';
import { StudyMatching } from '@/widgets/study-matching';

type Props = {
  state: StudyState;
  dispatch: Dispatch<StudyAction>;
};

export function StudyStage({ state, dispatch }: Props) {
  const word = currentWord(state);
  const next = () => {
    dispatch({ type: 'next' });
  };

  switch (state.stage) {
    case 'introduction':
      return word ? <StudyIntroduction key={word.id} word={word} onNext={next} /> : null;
    case 'matching':
      return (
        <StudyMatching
          words={state.words}
          matchingOrder={state.matchingOrder}
          matchedIds={state.matchedIds}
          selection={state.selection}
          pairResult={state.pairResult}
          complete={matchingIsComplete(state)}
          onSelectLeft={(id) => {
            dispatch({ type: 'selectLeft', id });
          }}
          onSelectRight={(id) => {
            dispatch({ type: 'selectRight', id });
          }}
          onNext={next}
        />
      );
    case 'sentence':
    case 'definition':
      return word ? (
        <StudyAnswer
          key={`${state.stage}:${word.id}`}
          stage={state.stage}
          word={word}
          status={state.answerStatus}
          attempts={state.attempts}
          attemptsLeft={attemptsLeft(state)}
          expected={expectedAnswer(state) ?? ''}
          onSubmit={(answer) => {
            dispatch({ type: 'submit', answer });
          }}
          onNext={next}
        />
      ) : null;
    case 'forms':
    case 'past_simple':
      return null;
  }
}
