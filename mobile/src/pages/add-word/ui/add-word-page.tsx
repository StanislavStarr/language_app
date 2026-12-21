import { useRouter } from 'expo-router';
import { useEffect, useReducer, useRef, useState } from 'react';

import { useListedPhrasalVerbTexts } from '@/entities/phrasal-verb';
import { LookupResult, type LookupTarget, useLookupWord } from '@/features/add-word-to-vocabulary';
import { getErrorMessage } from '@/shared/api';
import { showNotice } from '@/shared/lib';
import { AppText, Button, Card, FormError, LoadingState, Screen } from '@/shared/ui';

import { addWordFlowReducer } from '../lib/add-word-flow';
import { checkLookupForm, type LookupQuery } from '../lib/validate-lookup-form';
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

type Props = {
  initialText?: string;
};

function initialTarget(text: string | undefined): LookupTarget | null {
  if (text === undefined) {
    return null;
  }
  const check = checkLookupForm(text, '');
  return check.valid ? { kind: 'manual', ...check.query } : null;
}

export function AddWordPage({ initialText }: Props) {
  const [step, dispatch] = useReducer(addWordFlowReducer, 'form');
  const [values, setValues] = useState({ ...EMPTY_FORM, text: initialText ?? '' });
  const [errors, setErrors] = useState<LookupFormErrors>({});
  const [target, setTarget] = useState(() => initialTarget(initialText));
  const listedPhrasalVerbs = useListedPhrasalVerbTexts().data;
  const lookup = useLookupWord();
  const router = useRouter();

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
    const check = checkLookupForm(values.text, values.context, listedPhrasalVerbs);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    search(check.query);
  };

  const autoSearched = useRef(false);
  useEffect(() => {
    if (target !== null && !autoSearched.current) {
      autoSearched.current = true;
      lookup.mutate(target, {
        onSuccess: () => {
          dispatch({ type: 'searched' });
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (step === 'form') {
    return (
      <Screen
        belowHeader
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
      <Screen belowHeader>
        <QuerySummary text={values.text} />
        <LoadingState label="Ищем значения…" />
      </Screen>
    );
  }
  if (lookup.error) {
    return (
      <Screen
        belowHeader
        footer={<Button label="Изменить запрос" variant="secondary" onPress={edit} />}
      >
        <QuerySummary text={values.text} />
        <FormError message={getErrorMessage(lookup.error)} />
      </Screen>
    );
  }
  if (lookup.data && target?.kind === 'manual') {
    return (
      <Screen belowHeader>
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
            router.back();
            showNotice({ message: 'Слово добавлено' });
          }}
        />
      </Screen>
    );
  }
  return null;
}
