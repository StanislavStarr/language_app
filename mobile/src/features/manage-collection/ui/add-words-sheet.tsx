import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useVocabularyList, type VocabularyItem } from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  BORDER_WIDTH,
  Button,
  FormError,
  SPACING,
  useSheetBottomPadding,
  useTheme,
} from '@/shared/ui';

import { useAddWordsToCollection } from '../api/use-add-words-to-collection';

const SHEET_MAX_HEIGHT = '85%';

type Props = {
  collectionId: string;
  onClose: () => void;
};

function isInCollection(item: VocabularyItem, collectionId: string): boolean {
  return item.collections.some((collection) => collection.id === collectionId);
}

export function AddWordsSheet({ collectionId, onClose }: Props) {
  const { colors, radii, spacing } = useTheme();
  const bottomPadding = useSheetBottomPadding(spacing.s20);
  const list = useVocabularyList({});
  const add = useAddWordsToCollection();
  const [selected, setSelected] = useState<readonly string[]>([]);
  const available = (list.data?.pages.flatMap((page) => page.items) ?? []).filter(
    (item) => !isInCollection(item, collectionId),
  );
  const chosen = selected.filter((id) => available.some((item) => item.id === id));
  const toggle = (itemId: string) => {
    setSelected((current) =>
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId],
    );
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderTopLeftRadius: radii.r24,
              borderTopRightRadius: radii.r24,
              padding: spacing.s20,
              paddingBottom: bottomPadding,
              gap: spacing.md,
            },
          ]}
        >
          <AppText variant="heading">Добавить слова</AppText>
          <AppText variant="caption" tone="muted">
            Выбери слова из словаря. Одно слово может быть в нескольких темах.
          </AppText>
          {available.length === 0 && !list.hasNextPage ? (
            <AppText tone="muted">Все слова из словаря уже в этой теме.</AppText>
          ) : (
            <ScrollView contentContainerStyle={styles.options} showsVerticalScrollIndicator={false}>
              {available.map((item) => {
                const checked = chosen.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={item.lexeme.text}
                    accessibilityState={{ checked }}
                    onPress={() => {
                      toggle(item.id);
                    }}
                    style={[
                      styles.option,
                      {
                        backgroundColor: checked ? colors.primarySoft : colors.surface,
                        borderColor: checked ? colors.primary : colors.border,
                        borderRadius: radii.r16,
                        padding: spacing.md,
                      },
                    ]}
                  >
                    <AppText variant="button">{item.lexeme.text}</AppText>
                    <AppText variant="caption" tone="muted">
                      {item.meaning.translations.join(', ') || item.meaning.gloss}
                    </AppText>
                  </Pressable>
                );
              })}
              {list.hasNextPage ? (
                <Button
                  label="Показать ещё"
                  variant="link"
                  loading={list.isFetchingNextPage}
                  onPress={() => {
                    void list.fetchNextPage();
                  }}
                />
              ) : null}
            </ScrollView>
          )}
          {add.error ? <FormError message={getErrorMessage(add.error)} /> : null}
          <Button
            label={chosen.length === 0 ? 'Добавить' : `Добавить (${String(chosen.length)})`}
            disabled={chosen.length === 0}
            loading={add.isPending}
            onPress={() => {
              add.mutate({ collectionId, itemIds: chosen }, { onSuccess: onClose });
            }}
          />
          <Button label="Отмена" variant="secondary" onPress={onClose} disabled={add.isPending} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: SHEET_MAX_HEIGHT },
  options: { gap: SPACING.sm },
  option: { borderWidth: BORDER_WIDTH, gap: SPACING.xs },
});
