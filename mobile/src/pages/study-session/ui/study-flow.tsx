import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import type { StudySession } from '@/entities/study-session';
import { getErrorMessage } from '@/shared/api';
import { AppText, ErrorState, LoadingState } from '@/shared/ui';

import { useCompleteStudySession } from '../api/use-complete-study-session';
import { useStudyFlow } from '../model/use-study-flow';
import { StudyStage } from './study-stage';
import { StudySummary } from './study-summary';

type Props = {
  session: StudySession;
};

export function StudyFlow({ session }: Props) {
  const router = useRouter();
  const [state, dispatch] = useStudyFlow(session);
  const complete = useCompleteStudySession(session.id);
  const { finished } = state;
  const { mutate, isIdle } = complete;
  const alreadyCompleted = session.status === 'completed';

  useEffect(() => {
    if (finished && isIdle && !alreadyCompleted) {
      mutate();
    }
  }, [finished, isIdle, alreadyCompleted, mutate]);

  if (!finished) {
    const position = `${String(state.itemIndex + 1)} из ${String(state.words.length)}`;
    return (
      <>
        {state.stage === 'matching' ? null : <AppText tone="muted">{`Слово ${position}`}</AppText>}
        <StudyStage state={state} dispatch={dispatch} />
      </>
    );
  }
  if (complete.error) {
    return (
      <ErrorState
        message={getErrorMessage(complete.error)}
        onRetry={() => {
          complete.mutate();
        }}
      />
    );
  }
  if (!alreadyCompleted && !complete.isSuccess) {
    return <LoadingState />;
  }
  return (
    <StudySummary
      studiedCount={complete.data?.studied_count ?? session.items.length}
      onDone={() => {
        router.back();
      }}
    />
  );
}
