import { useReducer, useState } from 'react';

import { getErrorMessage } from '@/shared/api';
import { Button, FormError, LoadingState, Screen } from '@/shared/ui';

import { useLookupWord } from '../api/use-lookup-word';
import { addWordFlowReducer } from '../lib/add-word-flow';
import type { LookupQuery } from '../lib/validate-lookup-form';
import { AddedState } from './added-state';
import { LookupForm, type LookupFormValues } from './lookup-form';
import { LookupResult } from './lookup-result';

const EMPTY_FORM: LookupFormValues = { text: '', context: '', collectionIds: [] };

export function AddWordPage() {
  const [step, dispatch] = useReducer(addWordFlowReducer, 'form');
  const [values, setValues] = useState(EMPTY_FORM);
  const [query, setQuery] = useState<LookupQuery | null>(null);
  const lookup = useLookupWord();

  const edit = () => {
    lookup.reset();
    dispatch({ type: 'edit' });
  };

  const search = (next: LookupQuery) => {
    setQuery(next);
    lookup.mutate(next, {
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
      {step === 'result' && lookup.data && query ? (
        <LookupResult
          lookup={lookup.data}
          query={query}
          collectionIds={values.collectionIds}
          onSuggestion={(text) => {
            setValues({ ...values, text });
            search({ ...query, text });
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
