import type { Dispatch } from 'react';

import {
  attemptsLeft,
  expectedForms,
  type StudySession,
  studyStageStep,
  suitcaseRound,
  type VerbAction,
  type VerbState,
} from '@/entities/study-session';
import { Screen, StepHeader } from '@/shared/ui';
import { StudySuitcase, StudyVerbExercise, StudyVerbIntroduction } from '@/widgets/study-verbs';

import { useVerbFlow } from '../model/use-verb-flow';
import { CompletionGate } from './completion-gate';
import { StudyMenu } from './study-menu';

type Props = {
  session: StudySession;
};

function VerbStage({ state, dispatch }: { state: VerbState; dispatch: Dispatch<VerbAction> }) {
  const verb = state.verbs[state.itemIndex];
  if (verb === undefined) {
    return null;
  }
  const next = () => {
    dispatch({ type: 'next' });
  };
  if (state.stage === 'introduction') {
    return <StudyVerbIntroduction key={verb.id} verb={verb} onNext={next} />;
  }
  if (state.stage === 'suitcase') {
    return (
      <StudySuitcase
        key={`suitcase:${String(verb.id)}`}
        verb={verb}
        round={suitcaseRound(verb, state.seed)}
        status={state.answerStatus}
        attempts={state.attempts}
        attemptsLeft={attemptsLeft(state)}
        onSubmit={(answers) => {
          dispatch({ type: 'submit', answers });
        }}
        onReveal={() => {
          dispatch({ type: 'reveal' });
        }}
        onNext={next}
      />
    );
  }
  return (
    <StudyVerbExercise
      key={`${state.stage}:${String(verb.id)}`}
      stage={state.stage}
      verb={verb}
      status={state.answerStatus}
      attempts={state.attempts}
      attemptsLeft={attemptsLeft(state)}
      expected={expectedForms(state.stage, verb)}
      onSubmit={(answers) => {
        dispatch({ type: 'submit', answers });
      }}
      onNext={next}
    />
  );
}

function headerOf(state: VerbState) {
  const { step, total } = studyStageStep({ stages: state.stages, current_stage: state.stage });
  const position = `глагол ${String(state.itemIndex + 1)} / ${String(state.verbs.length)}`;
  const inside = state.verbs.length === 0 ? 0 : state.itemIndex / state.verbs.length;
  const value = (step - 1 + inside) / total;
  const left = `${state.stage === 'introduction' ? 'Знакомство' : 'Практика'} · ${position}`;
  return { left, value };
}

export function VerbFlow({ session }: Props) {
  const [state, dispatch] = useVerbFlow(session);
  const header = headerOf(state);

  return (
    <CompletionGate session={session} finished={state.finished}>
      <Screen belowHeader>
        <StudyMenu sessionId={session.id} />
        <StepHeader left={header.left} value={header.value} accessibilityLabel={header.left} />
        <VerbStage state={state} dispatch={dispatch} />
      </Screen>
    </CompletionGate>
  );
}
