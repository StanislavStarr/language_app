import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AudioButton,
  type LexemeSummary,
  type Meaning,
  PART_OF_SPEECH_LABEL,
} from '@/entities/lexeme';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, FormError, SPACING } from '@/shared/ui';

import { savedItemId } from '../lib/saved-item-id';
import type { LookupTarget } from '../model/lookup-target';
import { useMeaningChoice } from '../model/use-meaning-choice';
import type { CollectionPicker, CollectionPickerHelpers } from './lookup-hit';
import { MeaningList } from './meaning-list';
import { SaveSummary } from './save-summary';

const TRANSLATIONS_SEPARATOR = '; ';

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
  sourceLabel?: string;
  onAdded: () => void;
  onCardOpened?: () => void;
};

function translationOf(meaning: Meaning): string {
  return meaning.translations.join(TRANSLATIONS_SEPARATOR) || meaning.gloss;
}

export function LookupCard({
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
  sourceLabel,
  onAdded,
  onCardOpened,
}: Props) {
  const [othersOpen, setOthersOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const choice = useMeaningChoice({
    lexemeId: lexeme.id,
    firstMeanings,
    hasMore,
    recommended,
    savedMeaningIds,
    target,
    collectionIds,
    initialSelectedId: recommended?.meaningId ?? firstMeanings[0]?.id ?? null,
    onAdded,
    onCardOpened,
  });
  const { meanings, selected, selectedSaved, add, addSelected } = choice;

  const partOfSpeech = meanings[0] ? PART_OF_SPEECH_LABEL[meanings[0].part_of_speech] : null;
  const pronunciation = [lexeme.ipa, partOfSpeech].filter(Boolean).join(' · ');
  const contextTranslation =
    selected !== undefined && selected.id === recommended?.meaningId
      ? recommended.contextualTranslation
      : null;
  const pickerHelpers: CollectionPickerHelpers = {
    createLabel: choice.canSaveOnCreate ? 'Создать и сохранить' : 'Создать',
    onCreated: (collectionId) => {
      onCollectionCreated?.(collectionId);
      if (choice.canSaveOnCreate) {
        addSelected(collectionId);
      }
    },
  };
  const picker: ReactNode =
    typeof collectionPicker === 'function' ? collectionPicker(pickerHelpers) : collectionPicker;

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <View style={styles.word}>
          <AppText variant="heading">{lexeme.text}</AppText>
        </View>
        <AudioButton url={lexeme.audioUrl} label={`Произношение: ${lexeme.text}`} title="Слушать" />
      </View>
      {pronunciation ? (
        <AppText variant="caption" tone="muted">
          {pronunciation}
        </AppText>
      ) : null}
      {selected ? <AppText variant="title">{translationOf(selected)}</AppText> : null}
      {contextSentence ? (
        <Card tone="accent">
          <AppText variant="micro" tone="primary">
            В ЭТОМ ПРЕДЛОЖЕНИИ
          </AppText>
          <AppText>{contextSentence}</AppText>
          {contextTranslation ? <AppText tone="muted">{contextTranslation}</AppText> : null}
        </Card>
      ) : null}
      <View style={styles.links}>
        <Button
          label="Другие значения"
          variant="link"
          onPress={() => {
            setOthersOpen((open) => !open);
          }}
        />
        <Button
          label="В тему…"
          variant="link"
          onPress={() => {
            setCollectionsOpen((open) => !open);
          }}
        />
      </View>
      {othersOpen ? (
        <View style={styles.others}>
          <MeaningList
            choice={choice}
            lexemeId={lexeme.id}
            recommendedMeaningId={recommended?.meaningId ?? null}
            savedMeaningIds={savedMeaningIds}
            aiLimited={aiLimited}
            contextSentence={contextSentence}
          />
        </View>
      ) : null}
      {collectionsOpen ? picker : null}
      <SaveSummary collectionIds={collectionIds} hasContext={Boolean(contextSentence)} />
      {add.error && savedItemId(add.error) === null ? (
        <FormError message={getErrorMessage(add.error)} />
      ) : null}
      <Button
        label={selectedSaved ? 'Открыть карточку' : 'Добавить в словарь'}
        disabled={selected === undefined}
        loading={add.isPending}
        onPress={() => {
          addSelected();
        }}
      />
      {sourceLabel ? (
        <AppText variant="caption" tone="muted">
          {`Из ${sourceLabel}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.s12 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  word: { flex: 1 },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  others: { gap: SPACING.sm },
});
