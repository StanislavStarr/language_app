import { useRouter } from 'expo-router';

import { useIsFreePlan } from '@/entities/user';
import { AppText, Button, Card } from '@/shared/ui';

type Props = {
  title: string;
  text: string;
  onOpen?: () => void;
};

export function SubscriptionHint({ title, text, onOpen }: Props) {
  const router = useRouter();

  return (
    <Card>
      <AppText variant="title">{title}</AppText>
      <AppText tone="muted">{text}</AppText>
      <Button
        label="Что даёт подписка"
        variant="secondary"
        onPress={() => {
          router.push('/subscription');
          onOpen?.();
        }}
      />
    </Card>
  );
}

export function AiLimitCard({ onOpen }: { onOpen?: () => void }) {
  const free = useIsFreePlan();

  return free ? (
    <SubscriptionHint
      title="Подсказки значений на сегодня закончились"
      text="Значения из словаря работают как обычно. С подпиской подсказок по контексту больше."
      onOpen={onOpen}
    />
  ) : (
    <Card>
      <AppText variant="title">Подсказки значений на сегодня закончились</AppText>
      <AppText tone="muted">Попробуй найти значение в словаре или вернись завтра.</AppText>
    </Card>
  );
}
