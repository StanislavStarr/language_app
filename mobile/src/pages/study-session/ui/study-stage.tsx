import type { Dispatch } from 'react';

import {
  attemptsLeft,
  choiceOptions,
  currentWord,
  expectedAnswer,
  matchingIsComplete,
  type StudyAction,
  type StudyState,
} from '@/entities/study-session';
import { StudyAnswer, StudyChoice } from '@/widgets/study-answer';
import { StudyAssemble } from '@/widgets/study-assemble';
import { StudyIntroduction } from '@/widgets/study-introduction';
import { StudyMatching } from '@/widgets/study-matching';
import { StudyVanish } from '@/widgets/study-vanish';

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
      return word ? (
        <StudyChoice
          key={`sentence:${word.id}`}
          word={word}
          options={choiceOptions(state.words, word, expectedAnswer(state) ?? word.text)}
          expected={expectedAnswer(state) ?? word.text}
          status={state.answerStatus}
          onChoose={(answer) => {
            dispatch({ type: 'submit', answer });
          }}
          onNext={next}
        />
      ) : null;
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
    case 'assemble':
      return word ? (
        <StudyAssemble
          key={`assemble:${word.id}`}
          word={word}
          status={state.answerStatus}
          attempts={state.attempts}
          attemptsLeft={attemptsLeft(state)}
          onSubmit={(answer) => {
            dispatch({ type: 'submit', answer });
          }}
          onNext={next}
        />
      ) : null;
    case 'vanish':
      return state.vanish ? (
        <StudyVanish
          words={state.words}
          round={state.vanish}
          onHide={() => {
            dispatch({ type: 'hideWord' });
          }}
          onChoose={(answer) => {
            dispatch({ type: 'chooseTranslation', answer });
          }}
          onNext={next}
        />
      ) : null;
    case 'forms':
    case 'past_simple':
      return null;
  }
}
