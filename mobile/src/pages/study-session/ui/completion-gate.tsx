import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect } from 'react';

import type { StudySession } from '@/entities/study-session';
import { getErrorMessage } from '@/shared/api';
import { ErrorState, LoadingState } from '@/shared/ui';

import { useCompleteStudySession } from '../api/use-complete-study-session';
import { StudySummary } from './study-summary';

type Props = {
  session: StudySession;
  finished: boolean;
  children: ReactNode;
};

function studiedCount(session: StudySession): number {
  return session.kind === 'vocabulary' ? session.items.length : session.verbs.length;
}

export function CompletionGate({ session, finished, children }: Props) {
  const router = useRouter();
  const complete = useCompleteStudySession(session.id);
  const { mutate, isIdle } = complete;
  const alreadyCompleted = session.status === 'completed';

  useEffect(() => {
    if (finished && isIdle && !alreadyCompleted) {
      mutate();
    }
  }, [finished, isIdle, alreadyCompleted, mutate]);

  if (!finished) {
    return <>{children}</>;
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
      session={session}
      studiedCount={complete.data?.studied_count ?? studiedCount(session)}
      onDone={() => {
        router.back();
      }}
      toLibrary={() => {
        router.dismissTo('/');
      }}
    />
  );
}
