import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useVocabularyList, type VocabularyItem } from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  BORDER_WIDTH,
  Button,
  DISABLED_OPACITY,
  ErrorState,
  LoadingState,
  SPACING,
  TextField,
  useTheme,
} from '@/shared/ui';

import { isReadyForStudy } from '../lib/is-ready-for-study';
import { matchesQuery } from '../lib/matches-query';

type Props = {
  collectionId?: string;
  selectedIds: readonly string[];
  limitReached: boolean;
  onToggle: (itemId: string) => void;
};

type ChoiceProps = {
  item: VocabularyItem;
  selected: boolean;
  blocked: boolean;
  onToggle: (itemId: string) => void;
};

function WordChoice({ item, selected, blocked, onToggle }: ChoiceProps) {
  const { colors, radii, spacing } = useTheme();
  const ready = isReadyForStudy(item);
  const disabled = !ready || (blocked && !selected);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={item.lexeme.text}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={() => {
        onToggle(item.id);
      }}
      style={[
        styles.row,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderRadius: radii.r16,
          padding: spacing.md,
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
      ]}
    >
      <AppText variant="button">
        {selected ? `${item.lexeme.text} · выбрано` : item.lexeme.text}
      </AppText>
      <AppText variant="caption" tone="muted">
        {ready ? item.meaning.translations.join(', ') : 'Карточка не готова'}
      </AppText>
    </Pressable>
  );
}

export function ManualWordPicker({ collectionId, selectedIds, limitReached, onToggle }: Props) {
  const [query, setQuery] = useState('');
  const { data, isPending, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useVocabularyList({ collectionId });

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (data === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const items = data.pages.flatMap((page) => page.items);
  const available = items.filter(isReadyForStudy).length;
  const shown = items.filter((item) => matchesQuery(item, query));

  return (
    <View style={styles.list}>
      <TextField
        label={collectionId === undefined ? 'Поиск' : 'Поиск в теме'}
        value={query}
        onChangeText={setQuery}
        placeholder="Слово или перевод"
        plainInput
      />
      <AppText variant="caption" tone="primary">
        {`Выбрано ${String(selectedIds.length)} · доступно ${String(available)}`}
      </AppText>
      {shown.map((item) => (
        <WordChoice
          key={item.id}
          item={item}
          selected={selectedIds.includes(item.id)}
          blocked={limitReached}
          onToggle={onToggle}
        />
      ))}
      {hasNextPage ? (
        <Button
          label="Показать ещё"
          variant="link"
          loading={isFetchingNextPage}
          onPress={() => {
            void fetchNextPage();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.sm },
  row: { borderWidth: BORDER_WIDTH, gap: SPACING.xs },
});
