import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { type PhrasalVerb, usePhrasalVerbs } from '@/entities/phrasal-verb';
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

import { matchesPhrasalVerb } from '../lib/matches-phrasal-verb';
import { matchesParticle, type ParticleFilter, particleOptions } from '../lib/particle-filter';
import { PhrasalVerbRow } from './phrasal-verb-row';

function verbKey(verb: PhrasalVerb): string {
  return String(verb.id);
}

export function PhrasalVerbsPage() {
  const router = useRouter();
  const { data: verbs, isPending, error, refetch } = usePhrasalVerbs();
  const [query, setQuery] = useState('');
  const [particle, setParticle] = useState<ParticleFilter>(null);
  const options = useMemo(() => particleOptions(verbs ?? []), [verbs]);
  const shown = useMemo(
    () =>
      (verbs ?? []).filter(
        (verb) => matchesParticle(verb, particle) && matchesPhrasalVerb(verb, query),
      ),
    [verbs, query, particle],
  );
  const openVerb = useCallback(
    (verb: PhrasalVerb) => {
      router.push(`/phrasal-verbs/${String(verb.id)}`);
    },
    [router],
  );
  const renderVerb = useCallback(
    ({ item }: { item: PhrasalVerb }) => (
      <View style={styles.item}>
        <PhrasalVerbRow verb={item} onPress={openVerb} />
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
    return <EmptyState title="Список пуст" description="Фразовые глаголы пока не загружены." />;
  }
  return (
    <Screen belowHeader>
      <View style={styles.search}>
        <TextField
          label="Поиск"
          value={query}
          onChangeText={setQuery}
          placeholder="Выражение или перевод"
          plainInput
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.filtersScroll}
        contentContainerStyle={styles.filters}
      >
        {options.map((option) => (
          <Chip
            key={option.label}
            label={`${option.label} · ${String(option.count)}`}
            selected={particle === option.value}
            onPress={() => {
              setParticle(option.value);
            }}
          />
        ))}
      </ScrollView>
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
  filtersScroll: { flexGrow: 0, marginBottom: SPACING.md },
  filters: { gap: SPACING.xs },
  item: { marginBottom: SPACING.sm },
});
