import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { type Meaning, MeaningOption } from '@/entities/lexeme';
import { useIsFreePlan } from '@/entities/user';
import { getErrorMessage, isPlanRequiredError, isUsageLimitError } from '@/shared/api';
import { AppText, Button, FormError, SPACING } from '@/shared/ui';

import type { useMeaningChoice } from '../model/use-meaning-choice';
import { AiLimitCard, SubscriptionHint } from './subscription-hint';

type Choice = ReturnType<typeof useMeaningChoice>;

type Props = {
  choice: Choice;
  lexemeId: number;
  recommendedMeaningId: number | null;
  savedMeaningIds: readonly number[];
  aiLimited: boolean;
  contextSentence: string | null;
  onLeave?: () => void;
};

export function MeaningList({
  choice,
  lexemeId,
  recommendedMeaningId,
  savedMeaningIds,
  aiLimited,
  contextSentence,
  onLeave,
}: Props) {
  const { meanings, more, ai, canShowMore } = choice;
  const router = useRouter();
  const free = useIsFreePlan();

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
      {ai.error && !isUsageLimitError(ai.error) && !isPlanRequiredError(ai.error) ? (
        <FormError message={getErrorMessage(ai.error)} />
      ) : null}
      {isPlanRequiredError(ai.error) ? (
        <SubscriptionHint
          title="Значения от ИИ доступны с подпиской"
          text="Если в словаре нет нужного значения, подписка поможет найти его."
          onOpen={onLeave}
        />
      ) : null}
      {ai.data === undefined && !aiLimited && !isUsageLimitError(ai.error) ? (
        <Button
          label="Нет нужного значения"
          variant="link"
          loading={ai.isPending}
          onPress={() => {
            if (free) {
              router.push('/subscription');
              onLeave?.();
              return;
            }
            ai.mutate({ lexemeId, context: contextSentence });
          }}
        />
      ) : null}
      {aiLimited || isUsageLimitError(ai.error) ? <AiLimitCard onOpen={onLeave} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: SPACING.sm } });
