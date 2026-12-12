import { useReducer, useState } from 'react';

import { LookupResult, type LookupTarget, useLookupWord } from '@/features/add-word-to-vocabulary';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, FormError, LoadingState, Screen } from '@/shared/ui';

import { addWordFlowReducer } from '../lib/add-word-flow';
import { checkLookupForm, type LookupQuery } from '../lib/validate-lookup-form';
import { AddedState } from './added-state';
import { LookupForm, type LookupFormErrors, type LookupFormValues } from './lookup-form';

const EMPTY_FORM: LookupFormValues = { text: '', context: '', collectionIds: [] };

type SummaryProps = { text: string };

function QuerySummary({ text }: SummaryProps) {
  return (
    <>
      <AppText variant="label" tone="muted">
        Слово или выражение
      </AppText>
      <Card>
        <AppText>{text}</AppText>
      </Card>
    </>
  );
}

export function AddWordPage() {
  const [step, dispatch] = useReducer(addWordFlowReducer, 'form');
  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<LookupFormErrors>({});
  const [target, setTarget] = useState<LookupTarget | null>(null);
  const lookup = useLookupWord();

  const edit = () => {
    lookup.reset();
    dispatch({ type: 'edit' });
  };

  const search = (next: LookupQuery) => {
    const manual: LookupTarget = { kind: 'manual', ...next };
    setTarget(manual);
    lookup.mutate(manual, {
      onSuccess: () => {
        dispatch({ type: 'searched' });
      },
    });
  };

  const submit = () => {
    if (lookup.isPending) {
      return;
    }
    const check = checkLookupForm(values.text, values.context);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    search(check.query);
  };

  if (step === 'added') {
    return (
      <AddedState
        onAddAnother={() => {
          setValues({ ...EMPTY_FORM, collectionIds: values.collectionIds });
          lookup.reset();
          dispatch({ type: 'another' });
        }}
      />
    );
  }
  if (step === 'form') {
    return (
      <Screen
        scrollable
        footer={<Button label="Найти значения" onPress={submit} loading={lookup.isPending} />}
      >
        <LookupForm
          values={values}
          errors={errors}
          serverError={lookup.error ? getErrorMessage(lookup.error) : undefined}
          onChange={setValues}
          onSubmit={submit}
        />
      </Screen>
    );
  }
  if (lookup.isPending) {
    return (
      <Screen>
        <QuerySummary text={values.text} />
        <LoadingState label="Ищем значения…" />
      </Screen>
    );
  }
  if (lookup.error) {
    return (
      <Screen footer={<Button label="Изменить запрос" variant="secondary" onPress={edit} />}>
        <QuerySummary text={values.text} />
        <FormError message={getErrorMessage(lookup.error)} />
      </Screen>
    );
  }
  if (lookup.data && target?.kind === 'manual') {
    return (
      <Screen>
        <QuerySummary text={values.text} />
        <LookupResult
          lookup={lookup.data}
          target={target}
          collectionIds={values.collectionIds}
          pinned
          onSuggestion={(text) => {
            setValues({ ...values, text });
            search({ text, context: target.context });
          }}
          onEdit={edit}
          onAdded={() => {
            dispatch({ type: 'added' });
          }}
        />
      </Screen>
    );
  }
  return null;
}
