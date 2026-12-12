import { useState } from 'react';

import { CollectionChoice } from '@/features/add-word-to-vocabulary';
import { useCreateCollectionByName } from '@/features/manage-collection';
import { AppText, Button, Card, FormError, TextField } from '@/shared/ui';

export type LookupFormValues = {
  text: string;
  context: string;
  collectionIds: string[];
};

export type LookupFormErrors = { text?: string; context?: string };

type Props = {
  values: LookupFormValues;
  errors: LookupFormErrors;
  serverError?: string;
  onChange: (values: LookupFormValues) => void;
  onSubmit: () => void;
};

export function LookupForm({ values, errors, serverError, onChange, onSubmit }: Props) {
  const [withContext, setWithContext] = useState(values.context !== '');
  const createCollection = useCreateCollectionByName();

  const toggleCollection = (collectionId: string) => {
    const collectionIds = values.collectionIds.includes(collectionId)
      ? values.collectionIds.filter((id) => id !== collectionId)
      : [...values.collectionIds, collectionId];
    onChange({ ...values, collectionIds });
  };

  return (
    <>
      <AppText variant="heading">Слово из жизни — в твой словарь</AppText>
      <TextField
        label="Слово или выражение"
        value={values.text}
        onChangeText={(text) => {
          onChange({ ...values, text });
        }}
        error={errors.text}
        placeholder="например, look forward to"
        onSubmitEditing={onSubmit}
      />
      {withContext ? (
        <TextField
          label="Предложение, где встретили слово (необязательно)"
          value={values.context}
          onChangeText={(context) => {
            onChange({ ...values, context });
          }}
          error={errors.context}
          multiline
        />
      ) : (
        <Button
          label="Добавить предложение"
          variant="link"
          onPress={() => {
            setWithContext(true);
          }}
        />
      )}
      <CollectionChoice
        selectedIds={values.collectionIds}
        onToggle={toggleCollection}
        onCreate={createCollection}
        onCreated={toggleCollection}
      />
      <Card tone="accent">
        <AppText variant="title">Можно сохранить выражение</AppText>
        <AppText tone="muted">Например, look forward to. Найдём значение всей фразы.</AppText>
      </Card>
      {serverError ? <FormError message={serverError} /> : null}
    </>
  );
}
