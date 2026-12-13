import { FlashList } from '@shopify/flash-list';
import { memo, useCallback } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { TocEntry } from '@/entities/book';
import { AppText, BottomSheet, Button, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

type Props = {
  bookTitle: string;
  toc: readonly TocEntry[];
  currentIndex: number;
  onSelect: (chapterIndex: number) => void;
  onClose: () => void;
};

const LIST_HEIGHT_RATIO = 0.45;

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

export function TocSheet({ bookTitle, toc, currentIndex, onSelect, onClose }: Props) {
  const { height } = useWindowDimensions();
  const renderEntry = useCallback(
    ({ item }: { item: TocEntry }) => (
      <TocRow entry={item} selected={item.chapter_index === currentIndex} onSelect={onSelect} />
    ),
    [currentIndex, onSelect],
  );

  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.heading}>
        <AppText variant="title">Оглавление</AppText>
        <AppText variant="caption" tone="muted">
          {bookTitle}
        </AppText>
      </View>
      <View style={{ height: height * LIST_HEIGHT_RATIO }}>
        <FlashList
          data={toc}
          keyExtractor={entryKey}
          extraData={currentIndex}
          renderItem={renderEntry}
          initialScrollIndex={currentIndex}
        />
      </View>
      <Button label="Закрыть" variant="secondary" onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: SPACING.xs, paddingBottom: SPACING.sm },
  entry: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  entryTitle: { flex: 1 },
});
