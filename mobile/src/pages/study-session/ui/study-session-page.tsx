import { useStudySession } from '@/entities/study-session';
import { getErrorMessage } from '@/shared/api';
import { ErrorState, LoadingState, Screen } from '@/shared/ui';

import { StudyFlow } from './study-flow';

type Props = {
  sessionId: string;
};

export function StudySessionPage({ sessionId }: Props) {
  const { data: session, isPending, error, refetch } = useStudySession(sessionId);

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (session === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return (
    <Screen scrollable>
      <StudyFlow session={session} />
    </Screen>
  );
}
