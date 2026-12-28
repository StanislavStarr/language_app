import type { ReactNode } from 'react';

import {
  AudioButton,
  type LexemeSummary,
  type Meaning,
  PART_OF_SPEECH_LABEL,
} from '@/entities/lexeme';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, FormError, PinnedLayout } from '@/shared/ui';

import { savedItemId } from '../lib/saved-item-id';
import type { LookupTarget } from '../model/lookup-target';
import { useMeaningChoice } from '../model/use-meaning-choice';
import { MeaningList } from './meaning-list';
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
  const choice = useMeaningChoice({
    lexemeId: lexeme.id,
    firstMeanings,
    hasMore,
    recommended,
    savedMeaningIds,
    target,
    collectionIds,
    initialSelectedId: recommended?.meaningId ?? null,
    onAdded,
    onCardOpened,
  });
  const { meanings, selected, selectedSaved, add, addSelected } = choice;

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
      <AudioButton
        url={lexeme.audioUrl}
        text={lexeme.text}
        label={`Произношение: ${lexeme.text}`}
      />
      {contextSentence ? (
        <Card>
          <AppText variant="title">Контекст</AppText>
          <AppText tone="muted">{contextSentence}</AppText>
        </Card>
      ) : null}
      {recommended?.contextualTranslation ? (
        <AppText>{`В вашем контексте: ${recommended.contextualTranslation}`}</AppText>
      ) : null}
      <MeaningList
        choice={choice}
        lexemeId={lexeme.id}
        recommendedMeaningId={recommended?.meaningId ?? null}
        savedMeaningIds={savedMeaningIds}
        aiLimited={aiLimited}
        contextSentence={contextSentence}
        onLeave={onCardOpened}
      />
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

  return <PinnedLayout pinned={pinned} content={content} actions={actions} />;
}
