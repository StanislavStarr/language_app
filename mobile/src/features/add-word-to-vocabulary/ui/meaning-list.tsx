import { StyleSheet, View } from 'react-native';

import { type Meaning, MeaningOption } from '@/entities/lexeme';
import { getErrorMessage } from '@/shared/api';
import { AppText, Button, Card, FormError, SPACING } from '@/shared/ui';

import { isUsageLimit } from '../lib/saved-item-id';
import type { useMeaningChoice } from '../model/use-meaning-choice';

type Choice = ReturnType<typeof useMeaningChoice>;

type Props = {
  choice: Choice;
  lexemeId: number;
  recommendedMeaningId: number | null;
  savedMeaningIds: readonly number[];
  aiLimited: boolean;
  contextSentence: string | null;
};

export function MeaningList({
  choice,
  lexemeId,
  recommendedMeaningId,
  savedMeaningIds,
  aiLimited,
  contextSentence,
}: Props) {
  const { meanings, more, ai, canShowMore } = choice;

  return (
    <View style={styles.list}>
      {meanings.map((meaning: Meaning) => (
        <MeaningOption
          key={meaning.id}
          meaning={meaning}
          selected={meaning.id === choice.selectedId}
          recommended={meaning.id === recommendedMeaningId}
          saved={savedMeaningIds.includes(meaning.id)}
          onPress={(pressed) => {
            choice.select(pressed.id);
          }}
        />
      ))}
      {more.error ? <FormError message={getErrorMessage(more.error)} /> : null}
      {canShowMore ? (
        <Button
          label="Показать ещё значения"
          variant="link"
          loading={more.isFetching}
          onPress={choice.loadMore}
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
            ai.mutate({ lexemeId, context: contextSentence });
          }}
        />
      ) : null}
      {aiLimited ? (
        <Card>
          <AppText variant="title">Лимит AI на сегодня исчерпан</AppText>
          <AppText tone="muted">Попробуй найти значение в словаре или вернись завтра.</AppText>
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: SPACING.sm } });
