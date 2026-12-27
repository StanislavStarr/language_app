import { useIsFreePlan } from '@/entities/user';
import { AppText, Button, Card, PinnedLayout } from '@/shared/ui';

import { AiLimitCard, SubscriptionHint } from './subscription-hint';

type Props = {
  heading?: string;
  typoSuggestion: string | null;
  aiLimited: boolean;
  contextSentence?: string | null;
  pinned?: boolean;
  onSuggestion: (text: string) => void;
  onEdit?: () => void;
  onLeave?: () => void;
};

export function LookupMiss({
  heading,
  typoSuggestion,
  aiLimited,
  contextSentence = null,
  pinned = false,
  onSuggestion,
  onEdit,
  onLeave,
}: Props) {
  const free = useIsFreePlan();
  const content = (
    <>
      {heading ? <AppText variant="heading">{heading}</AppText> : null}
      {contextSentence ? (
        <Card>
          <AppText variant="title">Контекст</AppText>
          <AppText tone="muted">{contextSentence}</AppText>
        </Card>
      ) : null}
      {typoSuggestion ? (
        <Card tone="accent">
          <AppText variant="title">{`Возможно, вы имели в виду «${typoSuggestion}»?`}</AppText>
        </Card>
      ) : (
        <Card>
          <AppText variant="title">Ничего не найдено</AppText>
          <AppText tone="muted">Проверь написание или попробуй другое слово.</AppText>
        </Card>
      )}
      {aiLimited ? <AiLimitCard onOpen={onLeave} /> : null}
      {free && !aiLimited && !typoSuggestion ? (
        <SubscriptionHint
          title="Значения от ИИ доступны с подпиской"
          text="Если слова нет в словаре, подписка найдёт его значения."
          onOpen={onLeave}
        />
      ) : null}
    </>
  );
  const actions = (
    <>
      {typoSuggestion ? (
        <Button
          label={`Искать «${typoSuggestion}»`}
          onPress={() => {
            onSuggestion(typoSuggestion);
          }}
        />
      ) : null}
      {onEdit ? (
        <Button
          label="Изменить запрос"
          variant={typoSuggestion ? 'link' : 'secondary'}
          onPress={onEdit}
        />
      ) : null}
    </>
  );

  return <PinnedLayout pinned={pinned} content={content} actions={actions} />;
}
