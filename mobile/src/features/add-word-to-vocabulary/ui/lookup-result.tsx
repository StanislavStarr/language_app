import type { components } from '@/shared/api';

import type { LookupTarget } from '../model/lookup-target';
import { type CollectionPicker, LookupHit } from './lookup-hit';
import { LookupMiss } from './lookup-miss';

type Props = {
  lookup: components['schemas']['LookupResponse'];
  target: LookupTarget;
  collectionIds: readonly string[];
  collectionPicker?: CollectionPicker;
  onCollectionCreated?: (collectionId: string) => void;
  pinned?: boolean;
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
  onCollectionCreated,
  pinned = false,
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
        contextSentence={lookup.context_sentence}
        pinned={pinned}
        onSuggestion={onSuggestion}
        onEdit={onEdit}
      />
    );
  }
  const { lexeme } = lookup;
  return (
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
      onCollectionCreated={onCollectionCreated}
      pinned={pinned}
      typoSuggestion={lookup.typo_suggestion}
      onSuggestion={onSuggestion}
      onEdit={onEdit}
      onAdded={onAdded}
      onCardOpened={onCardOpened}
    />
  );
}
