import { Stack, useRouter } from 'expo-router';

import { useBooks } from '@/entities/book';
import { AudioButton, PART_OF_SPEECH_LABEL } from '@/entities/lexeme';
import {
  EnrichmentStatusBadge,
  isEnrichmentInProgress,
  type VocabularyItem,
} from '@/entities/vocabulary-item';
import { StudyStartButton } from '@/features/start-study-session';
import { AppText, Card, Screen } from '@/shared/ui';

import { WordMenu } from './word-menu';

type Props = {
  item: VocabularyItem;
};

function notesSummary(item: VocabularyItem): string {
  const note = item.personal_note ? '1 заметка' : 'Заметок нет';
  const collections = item.collections.map((collection) => collection.name).join(', ');
  return [note, collections].filter(Boolean).join(' · ');
}

export function WordCardContent({ item }: Props) {
  const router = useRouter();
  const books = useBooks();
  const preparing = isEnrichmentInProgress(item.enrichment_status);
  const translations = item.meaning.translations.join('; ');
  const bookTitle = books.data?.find((book) => book.id === item.book_id)?.title;
  const pronunciation = [item.lexeme.ipa, PART_OF_SPEECH_LABEL[item.meaning.part_of_speech]]
    .filter(Boolean)
    .join(' · ');
  const definition = item.content?.definition ?? item.meaning.gloss;

  return (
    <Screen
      belowHeader
      scrollable
      footer={<StudyStartButton itemId={item.id} label="Учить слово" />}
    >
      <Stack.Screen options={{ headerRight: () => <WordMenu item={item} /> }} />
      <AppText variant="heading">{item.lexeme.text}</AppText>
      <AppText variant="caption" tone="muted">
        {pronunciation}
      </AppText>
      <AudioButton
        url={item.lexeme.audio_url}
        text={item.lexeme.text}
        label={`Произношение: ${item.lexeme.text}`}
      />
      <EnrichmentStatusBadge status={item.enrichment_status} />
      {preparing ? <AppText tone="muted">Подготавливаем карточку…</AppText> : null}
      {item.enrichment_status === 'pending' ? (
        <AppText tone="muted">Определение и пример появятся, когда начнёшь учить слово.</AppText>
      ) : null}
      <Card>
        <AppText variant="title">{translations || definition}</AppText>
        {translations ? <AppText tone="muted">{definition}</AppText> : null}
      </Card>
      {item.source_context ? (
        <Card>
          <AppText variant="title">
            {item.book_id === null ? 'Контекст' : 'Пример из книги'}
          </AppText>
          <AppText tone="muted">{item.source_context}</AppText>
          {item.context_translation ? (
            <AppText tone="muted">{item.context_translation}</AppText>
          ) : null}
        </Card>
      ) : null}
      {item.content?.example ? (
        <Card>
          <AppText variant="title">Пример</AppText>
          <AppText tone="muted">{item.content.example}</AppText>
        </Card>
      ) : null}
      {bookTitle ? (
        <AppText variant="caption" tone="muted">
          {bookTitle}
        </AppText>
      ) : null}
      <Card
        onPress={() => {
          router.push(`/word/${item.id}/notes`);
        }}
        accessibilityLabel="Заметка и темы"
      >
        <AppText variant="button">Заметка и темы</AppText>
        <AppText variant="caption" tone="muted">
          {notesSummary(item)}
        </AppText>
      </Card>
    </Screen>
  );
}
