import { FlashList } from '@shopify/flash-list';

import type { StudyVerb } from '@/entities/study-session';
import { StudyStartButton } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { AppText, EmptyState, ErrorState, LoadingState, Screen } from '@/shared/ui';

import { useIrregularVerbs } from '../api/use-irregular-verbs';
import { VerbRow } from './verb-row';

function verbKey(verb: StudyVerb): string {
  return String(verb.id);
}

function renderVerb({ item }: { item: StudyVerb }) {
  return <VerbRow verb={item} />;
}

export function IrregularVerbsPage() {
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
  if (verbs.length === 0) {
    return <EmptyState title="Список пуст" description="Неправильные глаголы пока не загружены." />;
  }
  return (
    <Screen>
      <AppText variant="title">Неправильные глаголы</AppText>
      <StudyStartButton irregularVerbs />
      <AppText variant="caption" tone="muted">
        Base — Past Simple — Past Participle
      </AppText>
      <FlashList data={verbs} keyExtractor={verbKey} renderItem={renderVerb} />
    </Screen>
  );
}
