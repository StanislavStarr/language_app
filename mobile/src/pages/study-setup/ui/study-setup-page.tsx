import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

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
import { getErrorMessage, showUsageLimitNotice } from '@/shared/api';
import { wordsCount } from '@/shared/lib';
import { AppText, Button, Card, FormError, Screen, Segmented, TextField } from '@/shared/ui';

import { WORD_MECHANICS, type WordMechanic } from '../config/word-mechanics';
import { buildRequest, type SetupChoice } from '../lib/build-request';
import { usePrepareWords } from '../model/use-prepare-words';
import { ManualWordPicker } from './manual-word-picker';
import { StageChecklist } from './stage-checklist';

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
  const words = usePrepareWords();
  const [startProblem, setStartProblem] = useState<string | null>(null);
  const [sizeChoice, setSizeChoice] = useState(String(DEFAULT_SESSION_SIZE));
  const [customSize, setCustomSize] = useState('');
  const [chosenMode, setMode] = useState<Mode>(itemId === undefined ? 'random' : 'manual');
  const mode = irregularVerbs ? 'random' : chosenMode;
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(
    itemId === undefined ? [] : [itemId],
  );

  const [mechanics, setMechanics] = useState<readonly WordMechanic[]>(WORD_MECHANICS);
  const chosenMechanics = !irregularVerbs ? mechanics : undefined;

  const size = sizeChoice === 'custom' ? parseCustomSize(customSize) : Number(sizeChoice);
  const choice: SetupChoice | null =
    mode === 'manual'
      ? selectedIds.length >= MIN_SESSION_SIZE
        ? { mode, itemIds: selectedIds, collectionId, mechanics: chosenMechanics }
        : null
      : size === null
        ? null
        : { mode, size, collectionId, irregularVerbs, mechanics: chosenMechanics };
  const count = mode === 'manual' ? selectedIds.length : size;
  const startLabel = choice === null || count === null ? 'Начать' : `Начать · ${wordsCount(count)}`;

  const openSession = (request: SetupChoice) => {
    start.mutate(buildRequest(request), {
      onSuccess: (session) => {
        router.replace(`/study/${session.id}`);
      },
    });
  };

  const begin = async (picked: SetupChoice) => {
    setStartProblem(null);
    if (picked.mode === 'random' && picked.irregularVerbs) {
      openSession(picked);
      return;
    }
    const prepared = await words.prepare(
      picked.mode === 'manual'
        ? { itemIds: picked.itemIds }
        : { count: picked.size, collectionId: picked.collectionId },
    );
    if (prepared.cancelled) {
      return;
    }
    if (prepared.planClosed && picked.mode === 'manual') {
      router.push('/subscription');
      return;
    }
    if (prepared.limitReached) {
      showUsageLimitNotice();
    }
    if (picked.mode === 'random') {
      openSession(picked);
      return;
    }
    const readyIds = picked.itemIds.filter((id) => prepared.readyIds.includes(id));
    if (readyIds.length < MIN_SESSION_SIZE) {
      setStartProblem(
        `Для занятия нужно хотя бы ${String(MIN_SESSION_SIZE)} готовых слова. Попробуйте позже.`,
      );
      return;
    }
    openSession({ ...picked, itemIds: readyIds });
  };

  const toggleMechanic = (mechanic: WordMechanic) => {
    setMechanics((current) =>
      current.includes(mechanic)
        ? current.filter((value) => value !== mechanic)
        : WORD_MECHANICS.filter((value) => value === mechanic || current.includes(value)),
    );
  };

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
          label={words.preparing ? 'Готовим слова…' : startLabel}
          accessibilityLabel={words.preparing ? 'Готовим слова' : startLabel}
          disabled={choice === null}
          loading={start.isPending || words.preparing}
          onPress={() => {
            if (choice !== null) {
              void begin(choice).catch((error: unknown) => {
                setStartProblem(getErrorMessage(error));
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
          <StageChecklist selected={mechanics} onToggle={toggleMechanic} />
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
          <View>
            {irregularVerbs ? null : (
              <>
                <AppText variant="caption" tone="muted">
                  Механники выбираются в случайном порядке.
                </AppText>
              </>
            )}
            {mode === 'random' || irregularVerbs ? (
              <AppText variant="caption" tone="muted">
                Сперва слова, которые ещё не изучал.
              </AppText>
            ) : null}
          </View>
        </>
      ) : (
        <ManualWordPicker
          collectionId={collectionId}
          selectedIds={selectedIds}
          limitReached={selectedIds.length >= MAX_SESSION_SIZE}
          onToggle={toggle}
        />
      )}
      {words.progress !== null && words.progress.total > 0 ? (
        <AppText tone="muted">
          {`Готово ${String(words.progress.finished)} из ${String(words.progress.total)}`}
        </AppText>
      ) : null}
      {startProblem ? <FormError message={startProblem} /> : null}
      {start.error ? <FormError message={getErrorMessage(start.error)} /> : null}
    </Screen>
  );
}
