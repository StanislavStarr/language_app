import type { ReactNode } from 'react';

import type { components } from '@/shared/api';
import { AppText, Button } from '@/shared/ui';

import type { LookupTarget } from '../model/lookup-target';
import { LookupHit } from './lookup-hit';
import { LookupMiss } from './lookup-miss';

type Props = {
  lookup: components['schemas']['LookupResponse'];
  target: LookupTarget;
  collectionIds: readonly string[];
  collectionPicker?: ReactNode;
  onSuggestion: (text: string) => void;
  onEdit?: () => void;
  onAdded: () => void;
  onCardOpened?: () => void;
};

export function LookupResult({
  lookup,
  target,
  collectionIds,
  collectionPicker,
  onSuggestion,
  onEdit,
  onAdded,
  onCardOpened,
}: Props) {
  if (lookup.lexeme === null) {
    return (
      <LookupMiss
        typoSuggestion={lookup.typo_suggestion}
        aiLimited={lookup.ai_limited}
        onSuggestion={onSuggestion}
        onEdit={onEdit}
      />
    );
  }
  const { lexeme } = lookup;
  const hit = (
    <LookupHit
      key={lexeme.id}
      lexeme={{ id: lexeme.id, text: lexeme.text, ipa: lexeme.ipa, audioUrl: lexeme.audio_url }}
      firstMeanings={lookup.meanings}
      hasMore={lookup.has_more}
      recommended={
        lookup.recommended
          ? {
              meaningId: lookup.recommended.meaning_id,
              contextualTranslation: lookup.recommended.contextual_translation,
            }
          : null
      }
      savedMeaningIds={lookup.user_meaning_ids}
      aiLimited={lookup.ai_limited}
      target={target}
      contextSentence={lookup.context_sentence}
      collectionIds={collectionIds}
      collectionPicker={collectionPicker}
      onEdit={onEdit}
      onAdded={onAdded}
      onCardOpened={onCardOpened}
    />
  );
  if (lookup.typo_suggestion === null) {
    return hit;
  }
  const suggestion = lookup.typo_suggestion;
  return (
    <>
      <AppText>{`Возможно, вы имели в виду «${suggestion}»?`}</AppText>
      <Button
        label={`Искать «${suggestion}»`}
        variant="secondary"
        onPress={() => {
          onSuggestion(suggestion);
        }}
      />
      {hit}
    </>
  );
}
