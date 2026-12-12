import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import type { VocabularyItem } from '@/entities/vocabulary-item';
import { useDeleteWord } from '@/features/delete-word';
import { ActionSheet, Icon, MIN_TOUCH_TARGET } from '@/shared/ui';

type Props = {
  item: VocabularyItem;
};

export function WordMenu({ item }: Props) {
  const router = useRouter();
  const deleteWord = useDeleteWord();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Меню слова"
        onPress={() => {
          setOpen(true);
        }}
        style={styles.button}
      >
        <Icon name="ellipsis-horizontal" tone="primary" />
      </Pressable>
      {open ? (
        <ActionSheet
          actions={[
            {
              label: 'Удалить слово',
              destructive: true,
              onPress: () => {
                deleteWord({ id: item.id, name: item.lexeme.text });
                router.back();
              },
            },
          ]}
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
