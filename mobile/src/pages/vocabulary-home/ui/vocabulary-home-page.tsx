import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCollections } from '@/entities/collection';
import { LevelChip } from '@/entities/user';
import { useVocabularyCount, useVocabularyList } from '@/entities/vocabulary-item';
import { StudyHeroCard } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { useHiddenIdsStore, useWithoutHidden } from '@/shared/lib';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  SPACING,
} from '@/shared/ui';
import { WordList } from '@/widgets/word-list';

import { CollectionsSection } from './collections-section';

type VocabularyView = 'all' | 'themes';

const HEADER_RIGHT = <LevelChip />;
const EMPTY_WORDS = (
  <EmptyState
    title="Слов пока нет"
    description="Сохрани слово во время чтения или добавь его самостоятельно."
  />
);

export function VocabularyHomePage() {
  const router = useRouter();
  const [view, setView] = useState<VocabularyView>('all');
  const count = useVocabularyCount();
  const collections = useCollections();
  const list = useVocabularyList({});
  const hiddenIds = useHiddenIdsStore((state) => state.hiddenIds);
  const visibleCollections = useWithoutHidden(collections.data ?? []);

  if (count.data === undefined || collections.data === undefined) {
    const error = count.error ?? collections.error;
    return error ? (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void count.refetch();
          void collections.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  const loaded = list.data?.pages.flatMap((page) => page.items) ?? [];
  const pendingDelete = loaded.filter((item) => hiddenIds.includes(item.id)).length;
  const total = Math.max(0, count.data.total - pendingDelete);

  const empty = total === 0;
  const chips = (
    <View style={styles.chips}>
      <Chip
        label={`Все · ${String(total)}`}
        selected={view === 'all'}
        onPress={() => {
          setView('all');
        }}
      />
      <Chip
        label="Темы"
        selected={view === 'themes'}
        onPress={() => {
          setView('themes');
        }}
      />
      <Chip
        label="Глаголы"
        onPress={() => {
          router.push('/irregular-verbs');
        }}
      />
      <Chip
        label="Фразовые"
        onPress={() => {
          router.push('/phrasal-verbs');
        }}
      />
    </View>
  );

  if (empty && view === 'all') {
    return (
      <Screen insideTabs>
        <View style={styles.header}>
          <ScreenHeader title="Словарь" right={HEADER_RIGHT} />
        </View>
        <StudyHeroCard wordCount={0} />
        {chips}
        {EMPTY_WORDS}
        <Button
          label="Добавить слово"
          onPress={() => {
            router.push('/add-word');
          }}
        />
      </Screen>
    );
  }
  const header = (
    <>
      <ScreenHeader title="Словарь" right={HEADER_RIGHT} />
      <StudyHeroCard wordCount={total} />
      {chips}
      <View style={styles.section}>
        <AppText variant="title">{view === 'all' ? 'Недавно добавлены' : 'Темы'}</AppText>
        {view === 'all' ? (
          <Button
            label="Добавить"
            accessibilityLabel="Добавить слово"
            variant="link"
            onPress={() => {
              router.push('/add-word');
            }}
          />
        ) : null}
      </View>
    </>
  );

  return view === 'all' ? (
    <Screen insideTabs>
      <WordList header={header} empty={EMPTY_WORDS} />
    </Screen>
  ) : (
    <Screen scrollable insideTabs>
      {header}
      <CollectionsSection collections={visibleCollections} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: SPACING.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
