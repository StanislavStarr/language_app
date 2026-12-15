import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useCollections } from '@/entities/collection';
import { useVocabularyItem, type VocabularyItem } from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  BORDER_WIDTH,
  Button,
  ErrorState,
  FormError,
  LoadingState,
  Screen,
  SPACING,
  TextField,
  useTheme,
} from '@/shared/ui';

import { useSaveWordNotes } from '../api/use-save-word-notes';
import { MAX_NOTE_LENGTH } from '../config/limits';

type Props = {
  itemId: string;
};

type ContentProps = {
  item: VocabularyItem;
};

function WordNotesContent({ item }: ContentProps) {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const { data: collections, isPending, error: loadError, refetch } = useCollections();
  const save = useSaveWordNotes(item.id);
  const memberIds = item.collections.map((collection) => collection.id);
  const [note, setNote] = useState(item.personal_note ?? '');
  const [chosenIds, setChosenIds] = useState<readonly string[]>(memberIds);

  const toggle = (collectionId: string) => {
    setChosenIds((current) =>
      current.includes(collectionId)
        ? current.filter((id) => id !== collectionId)
        : [...current, collectionId],
    );
  };
  const submit = () => {
    const trimmed = note.trim();
    save.mutate(
      {
        note: trimmed === '' ? null : trimmed,
        noteChanged: trimmed !== (item.personal_note ?? ''),
        addTo: chosenIds.filter((id) => !memberIds.includes(id)),
        removeFrom: memberIds.filter((id) => !chosenIds.includes(id)),
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Сохранить" loading={save.isPending} onPress={submit} />}
    >
      <AppText variant="heading">{item.lexeme.text}</AppText>
      <TextField
        label="Твоя заметка"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={MAX_NOTE_LENGTH}
      />
      <AppText variant="title">Темы слова</AppText>
      {collections === undefined && isPending && !loadError ? <LoadingState /> : null}
      {collections === undefined && loadError ? (
        <ErrorState
          message={getErrorMessage(loadError)}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : null}
      {collections?.length === 0 ? (
        <AppText tone="muted">Тем пока нет. Создайте первую кнопкой ниже.</AppText>
      ) : null}
      {(collections ?? []).map((collection) => {
        const selected = chosenIds.includes(collection.id);
        return (
          <Pressable
            key={collection.id}
            accessibilityRole="checkbox"
            accessibilityLabel={collection.name}
            accessibilityState={{ checked: selected }}
            onPress={() => {
              toggle(collection.id);
            }}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
                borderRadius: radii.r16,
                padding: spacing.md,
              },
            ]}
          >
            <AppText variant="button">{collection.name}</AppText>
            <AppText variant="caption" tone="muted">
              {selected ? 'Выбрано' : 'Не выбрано'}
            </AppText>
          </Pressable>
        );
      })}
      <Button
        label="Создать тему"
        variant="secondary"
        onPress={() => {
          router.push('/collection/new');
        }}
      />
      {save.error ? <FormError message={getErrorMessage(save.error)} /> : null}
    </Screen>
  );
}

export function WordNotesPage({ itemId }: Props) {
  const { data: item, isPending, error, refetch } = useVocabularyItem(itemId);

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (item === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return <WordNotesContent item={item} />;
}

const styles = StyleSheet.create({
  option: { borderWidth: BORDER_WIDTH, gap: SPACING.xs },
});
