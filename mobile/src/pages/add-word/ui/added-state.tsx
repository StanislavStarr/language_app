import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState, Screen } from '@/shared/ui';

type Props = {
  onAddAnother: () => void;
};

export function AddedState({ onAddAnother }: Props) {
  const router = useRouter();

  return (
    <Screen
      footer={
        <View>
          <Button label="Добавить ещё" onPress={onAddAnother} />
          <Button
            label="Открыть словарь"
            variant="link"
            onPress={() => {
              router.back();
            }}
          />
        </View>
      }
    >
      <EmptyState
        title="Слово добавлено"
        description="Карточка готовится — статус виден в словаре."
      />
    </Screen>
  );
}
