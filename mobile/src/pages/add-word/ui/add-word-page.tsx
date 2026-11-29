import { useReducer, useState } from 'react';

import { LookupResult, type LookupTarget, useLookupWord } from '@/features/add-word-to-vocabulary';
import { getErrorMessage } from '@/shared/api';
import { Button, FormError, LoadingState, Screen } from '@/shared/ui';

import { addWordFlowReducer } from '../lib/add-word-flow';
import type { LookupQuery } from '../lib/validate-lookup-form';
import { AddedState } from './added-state';
import { LookupForm, type LookupFormValues } from './lookup-form';

const EMPTY_FORM: LookupFormValues = { text: '', context: '', collectionIds: [] };

export function AddWordPage() {
  const [step, dispatch] = useReducer(addWordFlowReducer, 'form');
  const [values, setValues] = useState(EMPTY_FORM);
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

  return (
    <Screen scrollable>
      {step === 'form' ? (
        <LookupForm
          values={values}
          submitting={lookup.isPending}
          serverError={lookup.error ? getErrorMessage(lookup.error) : undefined}
          onChange={setValues}
          onSubmit={search}
        />
      ) : null}
      {step === 'result' && lookup.isPending ? <LoadingState label="Ищем значения…" /> : null}
      {step === 'result' && lookup.error ? (
        <>
          <FormError message={getErrorMessage(lookup.error)} />
          <Button label="Изменить запрос" variant="secondary" onPress={edit} />
        </>
      ) : null}
      {step === 'result' && lookup.data && target?.kind === 'manual' ? (
        <LookupResult
          lookup={lookup.data}
          target={target}
          collectionIds={values.collectionIds}
          onSuggestion={(text) => {
            setValues({ ...values, text });
            search({ text, context: target.context });
          }}
          onEdit={edit}
          onAdded={() => {
            dispatch({ type: 'added' });
          }}
        />
      ) : null}
      {step === 'added' ? (
        <AddedState
          onAddAnother={() => {
            setValues({ ...EMPTY_FORM, collectionIds: values.collectionIds });
            lookup.reset();
            dispatch({ type: 'another' });
          }}
        />
      ) : null}
    </Screen>
  );
}
