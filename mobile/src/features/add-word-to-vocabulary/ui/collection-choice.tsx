import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCollections } from '@/entities/collection';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Chip, ErrorState, LoadingState, SPACING, TextField } from '@/shared/ui';

export type CreateResult = { ok: true; collectionId: string } | { ok: false; message: string };

type Props = {
  selectedIds: readonly string[];
  onToggle: (collectionId: string) => void;
  onCreate: (name: string) => Promise<CreateResult>;
  onCreated: (collectionId: string) => void;
  createLabel?: string;
};

export function CollectionChoice({
  selectedIds,
  onToggle,
  onCreate,
  onCreated,
  createLabel = 'Создать',
}: Props) {
  const { data: collections, isPending, error, refetch } = useCollections();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (collections === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const create = async () => {
    setBusy(true);
    setCreateError(null);
    const result = await onCreate(name);
    setBusy(false);
    if (result.ok) {
      setCreating(false);
      setName('');
      onCreated(result.collectionId);
    } else {
      setCreateError(result.message);
    }
  };

  return (
    <View style={styles.section}>
      <AppText variant="title">Темы · необязательно</AppText>
      <View style={styles.chips}>
        {collections.map((collection) => (
          <Chip
            key={collection.id}
            label={collection.name}
            selected={selectedIds.includes(collection.id)}
            soft
            onPress={() => {
              onToggle(collection.id);
            }}
          />
        ))}
        {creating ? null : (
          <Chip
            label="Добавить тему"
            onPress={() => {
              setCreating(true);
            }}
          />
        )}
      </View>
      {creating ? (
        <View style={styles.create}>
          <TextField
            label="Название новой темы"
            value={name}
            onChangeText={setName}
            error={createError ?? undefined}
            autoFocus
            onSubmitEditing={() => {
              void create();
            }}
          />
          <Button label={createLabel} loading={busy} onPress={() => void create()} />
          <Button
            label="Отмена"
            variant="link"
            disabled={busy}
            onPress={() => {
              setCreating(false);
              setName('');
              setCreateError(null);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.s12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  create: { gap: SPACING.xs },
});
