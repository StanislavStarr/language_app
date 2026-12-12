import { AppText, Button, Card } from '@/shared/ui';

import { PinnedActions } from './pinned-actions';

type Props = {
  typoSuggestion: string | null;
  aiLimited: boolean;
  contextSentence?: string | null;
  pinned?: boolean;
  onSuggestion: (text: string) => void;
  onEdit?: () => void;
};

export function LookupMiss({
  typoSuggestion,
  aiLimited,
  contextSentence = null,
  pinned = false,
  onSuggestion,
  onEdit,
}: Props) {
  const content = (
    <>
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
      {aiLimited ? (
        <Card>
          <AppText variant="title">Лимит AI на сегодня исчерпан</AppText>
          <AppText tone="muted">Попробуй найти значение в словаре или вернись завтра.</AppText>
        </Card>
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

  return <PinnedActions pinned={pinned} content={content} actions={actions} />;
}
