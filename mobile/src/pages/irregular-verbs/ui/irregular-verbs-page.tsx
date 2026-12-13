import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { StudyVerb } from '@/entities/study-session';
import { StudyStartButton } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SPACING,
  TextField,
} from '@/shared/ui';

import { useIrregularVerbs } from '../api/use-irregular-verbs';
import { matchesVerb } from '../lib/matches-verb';
import { VerbRow } from './verb-row';

function verbKey(verb: StudyVerb): string {
  return String(verb.id);
}

export function IrregularVerbsPage() {
  const router = useRouter();
  const { data: verbs, isPending, error, refetch } = useIrregularVerbs();
  const [query, setQuery] = useState('');
  const shown = useMemo(
    () => (verbs ?? []).filter((verb) => matchesVerb(verb, query)),
    [verbs, query],
  );
  const openVerb = useCallback(
    (verb: StudyVerb) => {
      router.push(`/irregular-verbs/${String(verb.id)}`);
    },
    [router],
  );
  const renderVerb = useCallback(
    ({ item }: { item: StudyVerb }) => (
      <View style={styles.item}>
        <VerbRow verb={item} onPress={openVerb} />
      </View>
    ),
    [openVerb],
  );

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
    <Screen footer={<StudyStartButton irregularVerbs />}>
      <TextField
        label="Поиск"
        value={query}
        onChangeText={setQuery}
        placeholder="Глагол или перевод"
        plainInput
      />
      <AppText variant="caption" tone="muted">
        Нажми на глагол, чтобы открыть формы.
      </AppText>
      <FlashList
        data={shown}
        keyExtractor={verbKey}
        renderItem={renderVerb}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<AppText tone="muted">Ничего не найдено.</AppText>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { marginBottom: SPACING.sm },
});
