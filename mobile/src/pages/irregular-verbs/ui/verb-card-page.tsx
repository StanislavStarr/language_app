import { getErrorMessage } from '@/shared/api';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';
import { VerbDetails } from '@/widgets/study-verbs';

import { useIrregularVerbs } from '../api/use-irregular-verbs';

type Props = {
  verbId: string;
};

export function VerbCardPage({ verbId }: Props) {
  const { data: verbs, isPending, error, refetch } = useIrregularVerbs();

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (verbs === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const verb = verbs.find((candidate) => String(candidate.id) === verbId);
  if (verb === undefined) {
    return <EmptyState title="Глагол не найден" description="Вернитесь к списку глаголов." />;
  }
  return (
    <Screen scrollable belowHeader>
      <VerbDetails verb={verb} />
    </Screen>
  );
}
