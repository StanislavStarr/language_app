import type { components } from '@/shared/api';

import type { LookupQuery } from '../lib/validate-lookup-form';
import { LookupHit } from './lookup-hit';
import { LookupMiss } from './lookup-miss';

type Props = {
  lookup: components['schemas']['LookupResponse'];
  query: LookupQuery;
  collectionIds: readonly string[];
  onSuggestion: (text: string) => void;
  onEdit: () => void;
  onAdded: () => void;
};

export function LookupResult({
  lookup,
  query,
  collectionIds,
  onSuggestion,
  onEdit,
  onAdded,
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
      query={query}
      collectionIds={collectionIds}
      onEdit={onEdit}
      onAdded={onAdded}
    />
  );
}
