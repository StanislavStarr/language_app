import { FlashList } from '@shopify/flash-list';
import { memo, useCallback } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import type { TocEntry } from '@/entities/book';
import { AppText, Button, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

type Props = {
  visible: boolean;
  toc: readonly TocEntry[];
  currentIndex: number;
  onSelect: (chapterIndex: number) => void;
  onClose: () => void;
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
  const { spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        onSelect(entry.chapter_index);
      }}
      style={[styles.entry, { paddingVertical: spacing.sm }]}
    >
      <AppText tone={selected ? 'default' : 'muted'}>{entry.title}</AppText>
    </Pressable>
  );
});

export function TocSheet({ visible, toc, currentIndex, onSelect, onClose }: Props) {
  const { colors, radii, spacing } = useTheme();
  const renderEntry = useCallback(
    ({ item }: { item: TocEntry }) => (
      <TocRow entry={item} selected={item.chapter_index === currentIndex} onSelect={onSelect} />
    ),
    [currentIndex, onSelect],
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderTopLeftRadius: radii.lg,
              borderTopRightRadius: radii.lg,
              padding: spacing.md,
              gap: spacing.md,
            },
          ]}
        >
          <AppText variant="title">Оглавление</AppText>
          <FlashList
            data={toc}
            keyExtractor={entryKey}
            extraData={currentIndex}
            renderItem={renderEntry}
          />
          <Button label="Закрыть" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '75%', minHeight: '40%' },
  entry: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
});
