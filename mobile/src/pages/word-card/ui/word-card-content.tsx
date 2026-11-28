import { useRouter } from 'expo-router';

import { AudioButton } from '@/entities/lexeme';
import {
  EnrichmentStatusBadge,
  isEnrichmentInProgress,
  type VocabularyItem,
} from '@/entities/vocabulary-item';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, FormError, Screen } from '@/shared/ui';

import { useDeleteWord } from '../api/use-delete-word';
import { confirmDeleteWord } from './confirm-delete-word';
import { PersonalNoteEditor } from './personal-note-editor';
import { WordCollectionsEditor } from './word-collections-editor';

type Props = {
  item: VocabularyItem;
};

export function WordCardContent({ item }: Props) {
  const router = useRouter();
  const remove = useDeleteWord(item.id);
  const preparing = isEnrichmentInProgress(item.enrichment_status);
  const translations = item.meaning.translations.join(', ');

  return (
    <Screen scrollable>
      <AppText variant="title">{item.lexeme.text}</AppText>
      {item.lexeme.ipa ? <AppText tone="muted">{item.lexeme.ipa}</AppText> : null}
      <AudioButton url={item.lexeme.audio_url} label={`Произношение: ${item.lexeme.text}`} />
      <EnrichmentStatusBadge status={item.enrichment_status} />
      {preparing ? <AppText tone="muted">Подготавливаем карточку…</AppText> : null}
      {translations ? <AppText>{translations}</AppText> : null}
      <AppText variant="caption" tone="muted">
        {item.meaning.gloss}
      </AppText>
      {item.content ? (
        <>
          <AppText variant="caption" tone="muted">
            Определение
          </AppText>
          <AppText>{item.content.definition}</AppText>
          <AppText variant="caption" tone="muted">
            Пример
          </AppText>
          <AppText>{item.content.example}</AppText>
        </>
      ) : null}
      {item.source_context ? (
        <>
          <AppText variant="caption" tone="muted">
            Контекст
          </AppText>
          <AppText>{item.source_context}</AppText>
        </>
      ) : null}
      <PersonalNoteEditor itemId={item.id} initialNote={item.personal_note} />
      <AppText variant="caption" tone="muted">
        Темы
      </AppText>
      <WordCollectionsEditor
        itemId={item.id}
        memberCollectionIds={item.collections.map((collection) => collection.id)}
      />
      {remove.error ? <FormError message={getErrorMessage(remove.error)} /> : null}
      <Button
        label="Удалить слово"
        variant="secondary"
        loading={remove.isPending}
        onPress={() => {
          confirmDeleteWord(item.lexeme.text, () => {
            remove.mutate(undefined, {
              onSuccess: () => {
                router.back();
              },
            });
          });
        }}
      />
    </Screen>
  );
}
