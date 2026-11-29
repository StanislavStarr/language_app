import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import {
  type BookTarget,
  CollectionChoice,
  LookupResult,
  type LookupTarget,
  useLookup,
} from '@/features/add-word-to-vocabulary';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, ErrorState, LoadingState, useTheme } from '@/shared/ui';

type Props = {
  target: BookTarget | null;
  onClose: () => void;
};

export function WordLookupSheet({ target, onClose }: Props) {
  return (
    <Modal visible={target !== null} animationType="slide" transparent onRequestClose={onClose}>
      {target === null ? null : (
        <SheetContent
          key={`${target.bookId}:${target.paragraphId}:${String(target.charStart)}`}
          initial={target}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

type ContentProps = {
  initial: BookTarget;
  onClose: () => void;
};

function SheetContent({ initial, onClose }: ContentProps) {
  const { colors, radii, spacing } = useTheme();
  const [target, setTarget] = useState<LookupTarget>(initial);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [added, setAdded] = useState(false);
  const lookup = useLookup(target);

  const toggleCollection = (collectionId: string) => {
    setCollectionIds((current) =>
      current.includes(collectionId)
        ? current.filter((id) => id !== collectionId)
        : [...current, collectionId],
    );
  };

  return (
    <View accessibilityViewIsModal style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            borderTopLeftRadius: radii.lg,
            borderTopRightRadius: radii.lg,
            padding: spacing.md,
          },
        ]}
      >
        <ScrollView contentContainerStyle={{ gap: spacing.md }}>
          {added ? (
            <>
              <AppText variant="title">Слово добавлено</AppText>
              <AppText tone="muted">Карточка готовится — статус виден в словаре.</AppText>
            </>
          ) : null}
          {!added && lookup.data === undefined && !lookup.error ? (
            <LoadingState label="Ищем значения…" />
          ) : null}
          {!added && lookup.error ? (
            <ErrorState
              message={getErrorMessage(lookup.error)}
              onRetry={() => {
                void lookup.refetch();
              }}
            />
          ) : null}
          {!added && lookup.data ? (
            <LookupResult
              lookup={lookup.data}
              target={target}
              collectionIds={collectionIds}
              collectionPicker={
                <CollectionChoice selectedIds={collectionIds} onToggle={toggleCollection} />
              }
              onSuggestion={(text) => {
                setTarget({ kind: 'manual', text, context: lookup.data.context_sentence });
              }}
              onAdded={() => {
                setAdded(true);
              }}
              onCardOpened={onClose}
            />
          ) : null}
          <Button label="Закрыть" variant="secondary" onPress={onClose} />
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '85%', minHeight: '40%' },
});
