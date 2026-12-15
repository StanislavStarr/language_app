import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useCollection } from '@/entities/collection';
import { useVocabularyCount } from '@/entities/vocabulary-item';
import {
  DEFAULT_SESSION_SIZE,
  MAX_SESSION_SIZE,
  MIN_SESSION_SIZE,
  parseCustomSize,
  SIZE_PRESETS,
  useStartStudySession,
} from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { wordsCount } from '@/shared/lib';
import { AppText, Button, Card, FormError, Screen, Segmented, TextField } from '@/shared/ui';

import { buildRequest, type SetupChoice } from '../lib/build-request';
import { ManualWordPicker } from './manual-word-picker';

type Props = {
  collectionId?: string;
  itemId?: string;
  irregularVerbs?: boolean;
};

type Mode = SetupChoice['mode'];

const MODE_OPTIONS = [
  { value: 'random' as const, label: 'Подобрать' },
  { value: 'manual' as const, label: 'Выбрать самому' },
];

const SIZE_OPTIONS = [
  ...SIZE_PRESETS.map((size) => ({
    value: String(size),
    label: String(size),
    accessibilityLabel: `${String(size)} слов`,
  })),
  { value: 'custom', label: 'Своё', accessibilityLabel: 'Своё количество' },
];

function AllWordsCard() {
  const total = useVocabularyCount();

  return (
    <Card tone="accent">
      <AppText variant="title">Все слова</AppText>
      <AppText variant="caption" tone="muted">
        {total.data ? `${wordsCount(total.data.total)} в словаре` : 'Весь словарь'}
      </AppText>
    </Card>
  );
}

function CollectionCard({ collectionId }: { collectionId: string }) {
  const collection = useCollection(collectionId);

  return (
    <Card tone="accent">
      <AppText variant="title">{collection.data?.name ?? 'Тема'}</AppText>
      <AppText variant="caption" tone="muted">
        {collection.data ? `${wordsCount(collection.data.item_count)} в теме` : 'Тема'}
      </AppText>
    </Card>
  );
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
  const count = mode === 'manual' ? selectedIds.length : size;
  const startLabel = choice === null || count === null ? 'Начать' : `Начать · ${wordsCount(count)}`;

  const toggle = (id: string) => {
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
    );
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={
        <Button
          label={startLabel}
          accessibilityLabel={startLabel}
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
      }
    >
      {mode === 'manual' ? (
        <AppText variant="heading">Выбор слов</AppText>
      ) : (
        <AppText variant="heading">
          {irregularVerbs ? 'Неправильные глаголы' : 'Небольшое занятие из твоих слов'}
        </AppText>
      )}
      {irregularVerbs ? (
        <AppText tone="muted">Три формы: Base, Past Simple, Past Participle.</AppText>
      ) : (
        <>
          {mode === 'random' ? (
            collectionId === undefined ? (
              <AllWordsCard />
            ) : (
              <CollectionCard collectionId={collectionId} />
            )
          ) : null}
          <Segmented
            title="Как подобрать слова"
            options={MODE_OPTIONS}
            value={mode}
            onChange={setMode}
          />
          {mode === 'random' ? (
            <AppText variant="caption" tone="muted">
              Сначала слова, которые ещё не изучал.
            </AppText>
          ) : null}
        </>
      )}
      {itemId !== undefined && selectedIds.length < MIN_SESSION_SIZE ? (
        <AppText tone="muted">Для занятия нужно хотя бы два слова: выберите ещё одно.</AppText>
      ) : null}
      {mode === 'random' ? (
        <>
          <AppText variant="title">Сколько слов</AppText>
          <Segmented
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
          {irregularVerbs ? null : (
            <>
              <Card>
                <AppText variant="title">Что будет в занятии</AppText>
                <AppText tone="muted">
                  Знакомство → пары → предложение → слово по определению.
                </AppText>
              </Card>
              <AppText variant="caption" tone="muted">
                Для выражений этап с предложением пропускается.
              </AppText>
            </>
          )}
        </>
      ) : (
        <ManualWordPicker
          collectionId={collectionId}
          selectedIds={selectedIds}
          limitReached={selectedIds.length >= MAX_SESSION_SIZE}
          onToggle={toggle}
        />
      )}
      {start.error ? <FormError message={getErrorMessage(start.error)} /> : null}
    </Screen>
  );
}
