import { AppText, Button } from '@/shared/ui';

type Props = {
  typoSuggestion: string | null;
  aiLimited: boolean;
  onSuggestion: (text: string) => void;
  onEdit?: () => void;
};

export function LookupMiss({ typoSuggestion, aiLimited, onSuggestion, onEdit }: Props) {
  return (
    <>
      {typoSuggestion ? (
        <>
          <AppText>{`Возможно, вы имели в виду «${typoSuggestion}»?`}</AppText>
          <Button
            label={`Искать «${typoSuggestion}»`}
            onPress={() => {
              onSuggestion(typoSuggestion);
            }}
          />
        </>
      ) : (
        <AppText>Не нашли такое слово. Проверьте написание.</AppText>
      )}
      {aiLimited ? (
        <AppText tone="muted">
          Подсказки ИИ на сегодня закончились: показаны только словарные данные.
        </AppText>
      ) : null}
      {onEdit ? <Button label="Изменить запрос" variant="secondary" onPress={onEdit} /> : null}
    </>
  );
}
