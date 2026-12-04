import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import {
  AudioButton,
  type LexemeSummary,
  type Meaning,
  MeaningOption,
  useLexemeMeanings,
} from '@/entities/lexeme';
import { getErrorMessage } from '@/shared/api';
import { trackEvent } from '@/shared/lib';
import { AppText, Button, FormError } from '@/shared/ui';

import { useAddWord } from '../api/use-add-word';
import { useAiMeanings } from '../api/use-ai-meanings';
import { MORE_MEANINGS_PAGE_SIZE } from '../config/limits';
import { mergeMeanings } from '../lib/merge-meanings';
import { isUsageLimit, savedItemId } from '../lib/saved-item-id';
import type { LookupTarget } from '../model/lookup-target';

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
  collectionPicker?: ReactNode;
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

  const addSelected = () => {
    if (selected === undefined) {
      return;
    }
    add.mutate(
      {
        target,
        meaningId: selected.id,
        collectionIds,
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

  return (
    <>
      <AppText variant="title">{lexeme.text}</AppText>
      {lexeme.ipa ? <AppText tone="muted">{lexeme.ipa}</AppText> : null}
      <AudioButton url={lexeme.audioUrl} label={`Произношение: ${lexeme.text}`} />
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
          label="Показать ещё"
          variant="secondary"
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
          variant="secondary"
          loading={ai.isPending}
          onPress={() => {
            ai.mutate({ lexemeId: lexeme.id, context: contextSentence });
          }}
        />
      ) : null}
      {aiLimited ? <AppText tone="muted">Подсказки ИИ на сегодня закончились.</AppText> : null}
      {add.error && savedItemId(add.error) === null ? (
        <FormError message={getErrorMessage(add.error)} />
      ) : null}
      {collectionPicker}
      <Button
        label={selectedSaved ? 'Открыть карточку' : 'Добавить в словарь'}
        disabled={selected === undefined}
        loading={add.isPending}
        onPress={addSelected}
      />
      {onEdit ? <Button label="Изменить запрос" variant="secondary" onPress={onEdit} /> : null}
    </>
  );
}
