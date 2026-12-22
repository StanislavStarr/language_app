import type { ReactNode } from 'react';

import { endSession, useSessionStore } from '@/entities/session';
import { useCurrentUser } from '@/entities/user';
import { getErrorMessage } from '@/shared/api';
import { Button, ErrorState, LoadingState, Screen } from '@/shared/ui';

type Props = {
  children: ReactNode;
};

export function ProfileGate({ children }: Props) {
  const signedIn = useSessionStore((state) => state.status === 'signed_in');
  const { data, error, refetch } = useCurrentUser(signedIn);

  if (!signedIn || data !== undefined) {
    return children;
  }
  if (error === null) {
    return <LoadingState />;
  }
  return (
    <Screen
      footer={
        <Button
          label="Выйти"
          variant="link"
          onPress={() => {
            void endSession();
          }}
        />
      }
    >
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    </Screen>
  );
}
