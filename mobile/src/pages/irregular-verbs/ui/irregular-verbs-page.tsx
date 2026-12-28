import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { StudyVerb } from '@/entities/study-session';
import { StudyStartButton } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SPACING,
  TextField,
} from '@/shared/ui';

import { useIrregularVerbs } from '../api/use-irregular-verbs';
import { matchesVerb } from '../lib/matches-verb';
import { countByFilter, matchesFilter, VERB_FILTERS, type VerbFilter } from '../lib/verb-filter';
import { VerbRow } from './verb-row';

function verbKey(verb: StudyVerb): string {
  return String(verb.id);
}

export function IrregularVerbsPage() {
  const router = useRouter();
  const { data: verbs, isPending, error, refetch } = useIrregularVerbs();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VerbFilter>('all');
  const counts = useMemo(() => countByFilter(verbs ?? []), [verbs]);
  const shown = useMemo(
    () => (verbs ?? []).filter((verb) => matchesFilter(verb, filter) && matchesVerb(verb, query)),
    [verbs, query, filter],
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
    <Screen footer={<StudyStartButton irregularVerbs />} belowHeader>
      <View style={styles.search}>
        <TextField
          label="Поиск"
          value={query}
          onChangeText={setQuery}
          placeholder="Глагол или перевод"
          plainInput
        />
      </View>
      <View style={styles.filters}>
        {VERB_FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={`${option.label} · ${String(counts[option.value])}`}
            selected={filter === option.value}
            onPress={() => {
              setFilter(option.value);
            }}
          />
        ))}
      </View>
      <FlashList
        showsVerticalScrollIndicator={false}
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
  search: { marginBottom: SPACING.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginBottom: SPACING.md },
  item: { marginBottom: SPACING.sm },
});
