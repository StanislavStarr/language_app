import { useRouter } from 'expo-router';

import { AppText, Button } from '@/shared/ui';

type Props = {
  onAddAnother: () => void;
};

export function AddedState({ onAddAnother }: Props) {
  const router = useRouter();

  return (
    <>
      <AppText variant="title">Слово добавлено</AppText>
      <AppText tone="muted">Карточка готовится — статус виден в словаре.</AppText>
      <Button label="Добавить ещё" onPress={onAddAnother} />
      <Button
        label="Открыть словарь"
        variant="secondary"
        onPress={() => {
          router.back();
        }}
      />
    </>
  );
}
