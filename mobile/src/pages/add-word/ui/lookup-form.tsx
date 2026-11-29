import { useState } from 'react';

import { CollectionChoice } from '@/features/add-word-to-vocabulary';
import { Button, FormError, TextField } from '@/shared/ui';

import { checkLookupForm, type LookupQuery } from '../lib/validate-lookup-form';

export type LookupFormValues = {
  text: string;
  context: string;
  collectionIds: string[];
};

type Props = {
  values: LookupFormValues;
  submitting: boolean;
  serverError?: string;
  onChange: (values: LookupFormValues) => void;
  onSubmit: (query: LookupQuery) => void;
};

export function LookupForm({ values, submitting, serverError, onChange, onSubmit }: Props) {
  const [errors, setErrors] = useState<{ text?: string; context?: string }>({});

  const submit = () => {
    const check = checkLookupForm(values.text, values.context);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    onSubmit(check.query);
  };
  const toggleCollection = (collectionId: string) => {
    const collectionIds = values.collectionIds.includes(collectionId)
      ? values.collectionIds.filter((id) => id !== collectionId)
      : [...values.collectionIds, collectionId];
    onChange({ ...values, collectionIds });
  };

  return (
    <>
      <TextField
        label="Слово или выражение"
        value={values.text}
        onChangeText={(text) => {
          onChange({ ...values, text });
        }}
        error={errors.text}
        placeholder="например, look forward to"
      />
      <TextField
        label="Предложение, где встретили слово (необязательно)"
        value={values.context}
        onChangeText={(context) => {
          onChange({ ...values, context });
        }}
        error={errors.context}
        multiline
      />
      <CollectionChoice selectedIds={values.collectionIds} onToggle={toggleCollection} />
      {serverError ? <FormError message={serverError} /> : null}
      <Button label="Найти значения" onPress={submit} loading={submitting} />
    </>
  );
}
