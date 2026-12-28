import { FlashList } from '@shopify/flash-list';
import { memo, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TocEntry } from '@/entities/book';
import { AppText, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

type Props = {
  toc: readonly TocEntry[];
  currentIndex: number;
  onSelect: (chapterIndex: number) => void;
};

function entryKey(entry: TocEntry): string {
  return String(entry.chapter_index);
}

type RowProps = {
  entry: TocEntry;
  selected: boolean;
  onSelect: (chapterIndex: number) => void;
};

const TocRow = memo(function TocRow({ entry, selected, onSelect }: RowProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        onSelect(entry.chapter_index);
      }}
      style={[
        styles.entry,
        {
          paddingHorizontal: spacing.md,
          borderRadius: radii.r16,
          backgroundColor: selected ? colors.primarySoft : undefined,
        },
      ]}
    >
      <View style={styles.entryTitle}>
        <AppText>{entry.title}</AppText>
      </View>
      {selected ? (
        <AppText variant="label" tone="primary">
          Читаешь
        </AppText>
      ) : null}
    </Pressable>
  );
});

export function TocList({ toc, currentIndex, onSelect }: Props) {
  const renderEntry = useCallback(
    ({ item }: { item: TocEntry }) => (
      <TocRow entry={item} selected={item.chapter_index === currentIndex} onSelect={onSelect} />
    ),
    [currentIndex, onSelect],
  );

  return (
    <FlashList
      showsVerticalScrollIndicator={false}
      data={toc}
      keyExtractor={entryKey}
      extraData={currentIndex}
      renderItem={renderEntry}
      initialScrollIndex={currentIndex}
    />
  );
}

const styles = StyleSheet.create({
  entry: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  entryTitle: { flex: 1 },
});
