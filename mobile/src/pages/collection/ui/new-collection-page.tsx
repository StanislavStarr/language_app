import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  checkCollectionName,
  MAX_COLLECTION_DESCRIPTION_LENGTH,
  useCreateCollection,
} from '@/features/manage-collection';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, FormError, Screen, TextField } from '@/shared/ui';

export function NewCollectionPage() {
  const router = useRouter();
  const create = useCreateCollection();
  const [name, setName] = useState('');
  const [description, setDescription] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | undefined>();

  const submit = () => {
    if (create.isPending) {
      return;
    }
    const check = checkCollectionName(name);
    if (!check.valid) {
      setValidationError(check.message);
      return;
    }
    setValidationError(undefined);
    const text = description?.trim();
    create.mutate(
      { name: check.name, description: text ? text : undefined },
      { onSuccess: (collection) => router.replace(`/collection/${collection.id}`) },
    );
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={<Button label="Создать тему" loading={create.isPending} onPress={submit} />}
    >
      <AppText variant="heading">Собери слова по смыслу</AppText>
      <TextField
        label="Название темы"
        value={name}
        onChangeText={setName}
        error={validationError}
        autoFocus
        onSubmitEditing={submit}
      />
      {description === null ? (
        <Button
          label="Добавить описание"
          variant="link"
          onPress={() => {
            setDescription('');
          }}
        />
      ) : (
        <TextField
          label="Описание"
          value={description}
          onChangeText={setDescription}
          maxLength={MAX_COLLECTION_DESCRIPTION_LENGTH}
          multiline
        />
      )}
      <AppText variant="caption" tone="muted">
        Одно слово может быть в нескольких темах.
      </AppText>
      {create.error ? <FormError message={getErrorMessage(create.error)} /> : null}
    </Screen>
  );
}
