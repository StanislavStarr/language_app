import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useCollection } from '@/entities/collection';
import {
  DEFAULT_SESSION_SIZE,
  MAX_SESSION_SIZE,
  MIN_SESSION_SIZE,
  parseCustomSize,
  SIZE_PRESETS,
  useStartStudySession,
} from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, FormError, OptionList, Screen, TextField } from '@/shared/ui';

import { buildRequest, type SetupChoice } from '../lib/build-request';
import { ManualWordPicker } from './manual-word-picker';

type Props = {
  collectionId?: string;
  itemId?: string;
  irregularVerbs?: boolean;
};

type Mode = SetupChoice['mode'];

const SIZE_OPTIONS = [
  ...SIZE_PRESETS.map((size) => ({
    value: String(size),
    label: `${String(size)} слов`,
  })),
  { value: 'custom' as const, label: 'Своё количество' },
];

const MODE_OPTIONS = [
  { value: 'random' as const, label: 'Случайно', hint: 'Сначала слова, которые ещё не изучали' },
  { value: 'manual' as const, label: 'Выбрать самому' },
];

function CollectionCaption({ collectionId }: { collectionId: string }) {
  const { data } = useCollection(collectionId);
  return <AppText tone="muted">{data ? `Тема: ${data.name}` : 'Тема'}</AppText>;
}

export function StudySetupPage({ collectionId, itemId, irregularVerbs = false }: Props) {
  const router = useRouter();
  const start = useStartStudySession();
  const [sizeChoice, setSizeChoice] = useState(String(DEFAULT_SESSION_SIZE));
  const [customSize, setCustomSize] = useState('');
  const [chosenMode, setMode] = useState<Mode>(itemId === undefined ? 'random' : 'manual');
  const mode = irregularVerbs ? 'random' : chosenMode;
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(
    itemId === undefined ? [] : [itemId],
  );

  const size = sizeChoice === 'custom' ? parseCustomSize(customSize) : Number(sizeChoice);
  const choice: SetupChoice | null =
    mode === 'manual'
      ? selectedIds.length >= MIN_SESSION_SIZE
        ? { mode, itemIds: selectedIds, collectionId }
        : null
      : size === null
        ? null
        : { mode, size, collectionId, irregularVerbs };

  const toggle = (itemId: string) => {
    setSelectedIds((ids) =>
      ids.includes(itemId) ? ids.filter((id) => id !== itemId) : [...ids, itemId],
    );
  };

  return (
    <Screen scrollable>
      <AppText variant="title">Занятие</AppText>
      {irregularVerbs ? (
        <AppText tone="muted">Неправильные глаголы</AppText>
      ) : collectionId === undefined ? (
        <AppText tone="muted">Все слова вперемешку</AppText>
      ) : (
        <CollectionCaption collectionId={collectionId} />
      )}
      {irregularVerbs ? null : (
        <OptionList title="Режим" options={MODE_OPTIONS} value={mode} onChange={setMode} />
      )}
      {mode === 'random' ? (
        <>
          <OptionList
            title="Сколько слов"
            options={SIZE_OPTIONS}
            value={sizeChoice}
            onChange={setSizeChoice}
          />
          {sizeChoice === 'custom' ? (
            <TextField
              label={`Количество слов (${String(MIN_SESSION_SIZE)}–${String(MAX_SESSION_SIZE)})`}
              numeric
              value={customSize}
              onChangeText={setCustomSize}
              error={
                customSize !== '' && size === null
                  ? 'Введите число в допустимых пределах.'
                  : undefined
              }
            />
          ) : null}
        </>
      ) : (
        <ManualWordPicker
          collectionId={collectionId}
          selectedIds={selectedIds}
          limitReached={selectedIds.length >= MAX_SESSION_SIZE}
          onToggle={toggle}
        />
      )}
      {itemId !== undefined && selectedIds.length < MIN_SESSION_SIZE ? (
        <AppText tone="muted">Для занятия нужно хотя бы два слова: выберите ещё одно.</AppText>
      ) : null}
      {start.error ? <FormError message={getErrorMessage(start.error)} /> : null}
      <Button
        label="Начать"
        disabled={choice === null}
        loading={start.isPending}
        onPress={() => {
          if (choice !== null) {
            start.mutate(buildRequest(choice), {
              onSuccess: (session) => {
                router.replace(`/study/${session.id}`);
              },
            });
          }
        }}
      />
    </Screen>
  );
}
