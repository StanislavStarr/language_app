import type { Dispatch } from 'react';

import {
  attemptsLeft,
  expectedForms,
  type StudySession,
  type VerbAction,
  type VerbState,
} from '@/entities/study-session';
import { AppText, Screen } from '@/shared/ui';
import { StudyVerbExercise, StudyVerbIntroduction } from '@/widgets/study-verbs';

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

export function VerbFlow({ session }: Props) {
  const [state, dispatch] = useVerbFlow(session);

  return (
    <CompletionGate session={session} finished={state.finished}>
      <Screen scrollable>
        <StudyMenu sessionId={session.id} />
        <AppText tone="muted">{`Глагол ${String(state.itemIndex + 1)} из ${String(state.verbs.length)}`}</AppText>
        <VerbStage state={state} dispatch={dispatch} />
      </Screen>
    </CompletionGate>
  );
}
