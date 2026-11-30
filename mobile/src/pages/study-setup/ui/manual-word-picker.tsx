import { Pressable, StyleSheet, View } from 'react-native';

import { useVocabularyList, type VocabularyItem } from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  Button,
  DISABLED_OPACITY,
  ErrorState,
  LoadingState,
  MIN_TOUCH_TARGET,
  SPACING,
  useTheme,
} from '@/shared/ui';

import { isReadyForStudy } from '../lib/is-ready-for-study';

type Props = {
  collectionId?: string;
  selectedIds: readonly string[];
  limitReached: boolean;
  onToggle: (itemId: string) => void;
};

function WordChoice({
  item,
  selected,
  blocked,
  onToggle,
}: {
  item: VocabularyItem;
  selected: boolean;
  blocked: boolean;
  onToggle: (itemId: string) => void;
}) {
  const { colors } = useTheme();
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
        { borderBottomColor: colors.border, opacity: disabled ? DISABLED_OPACITY : 1 },
      ]}
    >
      <AppText>{selected ? '☑' : '☐'}</AppText>
      <View style={styles.text}>
        <AppText>{item.lexeme.text}</AppText>
        <AppText variant="caption" tone="muted">
          {ready ? item.meaning.translations.join(', ') : 'Карточка не готова'}
        </AppText>
      </View>
    </Pressable>
  );
}

export function ManualWordPicker({ collectionId, selectedIds, limitReached, onToggle }: Props) {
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
  return (
    <View>
      <AppText variant="caption" tone="muted">
        {`Выбрано слов: ${String(selectedIds.length)}`}
      </AppText>
      {items.map((item) => (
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
          variant="secondary"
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
  row: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: SPACING.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: SPACING.sm,
  },
  text: { flex: 1 },
});
