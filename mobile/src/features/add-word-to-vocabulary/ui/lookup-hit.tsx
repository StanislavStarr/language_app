import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import {
  AudioButton,
  type LexemeSummary,
  type Meaning,
  MeaningOption,
  PART_OF_SPEECH_LABEL,
  useLexemeMeanings,
} from '@/entities/lexeme';
import { getErrorMessage } from '@/shared/api';
import { trackEvent } from '@/shared/lib';
import { AppText, Button, Card, FormError } from '@/shared/ui';

import { useAddWord } from '../api/use-add-word';
import { useAiMeanings } from '../api/use-ai-meanings';
import { MORE_MEANINGS_PAGE_SIZE } from '../config/limits';
import { mergeMeanings } from '../lib/merge-meanings';
import { isUsageLimit, savedItemId } from '../lib/saved-item-id';
import type { LookupTarget } from '../model/lookup-target';
import { PinnedActions } from './pinned-actions';
import { SaveSummary } from './save-summary';

export type CollectionPickerHelpers = {
  onCreated: (collectionId: string) => void;
  createLabel: string;
};

export type CollectionPicker = ReactNode | ((helpers: CollectionPickerHelpers) => ReactNode);

type Props = {
  lexeme: LexemeSummary;
  firstMeanings: readonly Meaning[];
  hasMore: boolean;
  recommended: { meaningId: number; contextualTranslation: string | null } | null;
  savedMeaningIds: readonly number[];
  aiLimited: boolean;
  target: LookupTarget;
  contextSentence: string | null;
  collectionIds: readonly string[];
  collectionPicker?: CollectionPicker;
  onCollectionCreated?: (collectionId: string) => void;
  pinned?: boolean;
  typoSuggestion?: string | null;
  onSuggestion?: (text: string) => void;
  onEdit?: () => void;
  onAdded: () => void;
  onCardOpened?: () => void;
};

export function LookupHit({
  lexeme,
  firstMeanings,
  hasMore,
  recommended,
  savedMeaningIds,
  aiLimited,
  target,
  contextSentence,
  collectionIds,
  collectionPicker,
  onCollectionCreated,
  pinned = false,
  typoSuggestion = null,
  onSuggestion,
  onEdit,
  onAdded,
  onCardOpened,
}: Props) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(recommended?.meaningId ?? null);
  const [showMore, setShowMore] = useState(false);
  const more = useLexemeMeanings({
    lexemeId: lexeme.id,
    startOffset: 0,
    pageSize: MORE_MEANINGS_PAGE_SIZE,
    enabled: showMore,
  });
  const ai = useAiMeanings();
  const add = useAddWord();

  const meanings = mergeMeanings(
    firstMeanings,
    more.data?.pages.flatMap((page) => page.meanings) ?? [],
    ai.data?.meanings ?? [],
  );
  const selected = meanings.find((meaning) => meaning.id === selectedId);
  const selectedSaved = selected !== undefined && savedMeaningIds.includes(selected.id);
  const canShowMore = hasMore && (!showMore || more.hasNextPage);

  const addSelected = (extraCollectionId?: string) => {
    if (selected === undefined) {
      return;
    }
    const ids =
      extraCollectionId === undefined ? collectionIds : [...collectionIds, extraCollectionId];
    add.mutate(
      {
        target,
        meaningId: selected.id,
        collectionIds: ids,
        contextTranslation:
          selected.id === recommended?.meaningId ? recommended.contextualTranslation : null,
      },
      {
        onSuccess: () => {
          if (recommended !== null) {
            trackEvent('meaning_chosen', {
              accepted_recommendation: selected.id === recommended.meaningId,
            });
          }
          onAdded();
        },
        onError: (error) => {
          const itemId = savedItemId(error);
          if (itemId !== null) {
            router.push(`/word/${itemId}`);
            onCardOpened?.();
          }
        },
      },
    );
  };

  const partOfSpeech = meanings[0] ? PART_OF_SPEECH_LABEL[meanings[0].part_of_speech] : null;
  const pronunciation = [lexeme.ipa, partOfSpeech].filter(Boolean).join(' · ');

  const canSaveOnCreate = selected !== undefined && !selectedSaved;
  const pickerHelpers: CollectionPickerHelpers = {
    createLabel: canSaveOnCreate ? 'Создать и сохранить' : 'Создать',
    onCreated: (collectionId) => {
      onCollectionCreated?.(collectionId);
      if (canSaveOnCreate) {
        addSelected(collectionId);
      }
    },
  };
  const content = (
    <>
      {typoSuggestion !== null && onSuggestion ? (
        <Card tone="accent">
          <AppText variant="title">{`Возможно, вы имели в виду «${typoSuggestion}»?`}</AppText>
          <Button
            label={`Искать «${typoSuggestion}»`}
            variant="link"
            onPress={() => {
              onSuggestion(typoSuggestion);
            }}
          />
        </Card>
      ) : null}
      <AppText variant="heading">{lexeme.text}</AppText>
      {pronunciation ? (
        <AppText variant="caption" tone="muted">
          {pronunciation}
        </AppText>
      ) : null}
      <AudioButton url={lexeme.audioUrl} label={`Произношение: ${lexeme.text}`} />
      {contextSentence ? (
        <Card>
          <AppText variant="title">Контекст</AppText>
          <AppText tone="muted">{contextSentence}</AppText>
        </Card>
      ) : null}
      {recommended?.contextualTranslation ? (
        <AppText>{`В вашем контексте: ${recommended.contextualTranslation}`}</AppText>
      ) : null}
      {meanings.map((meaning) => (
        <MeaningOption
          key={meaning.id}
          meaning={meaning}
          selected={meaning.id === selectedId}
          recommended={meaning.id === recommended?.meaningId}
          saved={savedMeaningIds.includes(meaning.id)}
          onPress={(pressed) => {
            setSelectedId(pressed.id);
          }}
        />
      ))}
      {more.error ? <FormError message={getErrorMessage(more.error)} /> : null}
      {canShowMore ? (
        <Button
          label="Показать ещё значения"
          variant="link"
          loading={more.isFetching}
          onPress={() => {
            if (showMore) {
              void more.fetchNextPage();
            } else {
              setShowMore(true);
            }
          }}
        />
      ) : null}
      {ai.data?.meanings.length === 0 ? (
        <AppText tone="muted">ИИ не нашёл новых значений.</AppText>
      ) : null}
      {ai.error ? <FormError message={getErrorMessage(ai.error)} /> : null}
      {ai.data === undefined && !aiLimited && !isUsageLimit(ai.error) ? (
        <Button
          label="Нет нужного значения"
          variant="link"
          loading={ai.isPending}
          onPress={() => {
            ai.mutate({ lexemeId: lexeme.id, context: contextSentence });
          }}
        />
      ) : null}
      {aiLimited ? (
        <Card>
          <AppText variant="title">Лимит AI на сегодня исчерпан</AppText>
          <AppText tone="muted">Попробуй найти значение в словаре или вернись завтра.</AppText>
        </Card>
      ) : null}
      {add.error && savedItemId(add.error) === null ? (
        <FormError message={getErrorMessage(add.error)} />
      ) : null}
      {typeof collectionPicker === 'function' ? collectionPicker(pickerHelpers) : collectionPicker}
      <SaveSummary collectionIds={collectionIds} hasContext={Boolean(contextSentence)} />
    </>
  );
  const actions = (
    <>
      <Button
        label={selectedSaved ? 'Открыть карточку' : 'Сохранить значение'}
        disabled={selected === undefined}
        loading={add.isPending}
        onPress={() => {
          addSelected();
        }}
      />
      {onEdit ? <Button label="Изменить запрос" variant="link" onPress={onEdit} /> : null}
    </>
  );

  return <PinnedActions pinned={pinned} content={content} actions={actions} />;
}
