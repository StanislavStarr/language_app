import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Icon, type IconName, Screen, SPACING } from '@/shared/ui';

type Feature = { icon: IconName; title: string; text: string };

const FEATURES: readonly Feature[] = [
  {
    icon: 'chatbubbles-outline',
    title: 'Вопросы по книге',
    text: 'Спрашивай о прочитанном: ответ с цитатами и без спойлеров.',
  },
  {
    icon: 'sparkles-outline',
    title: 'Значения от ИИ',
    text: 'Значения слов, которых нет в словаре, и «ещё значения» к любому слову.',
  },
  {
    icon: 'language-outline',
    title: 'Больше переводов',
    text: 'Больше переводов фрагментов книги в день на более сильной модели.',
  },
  {
    icon: 'albums-outline',
    title: 'Больше карточек и подсказок',
    text: 'Больше слов с определением и примером и больше подсказок значения по контексту каждый день.',
  },
  {
    icon: 'volume-high-outline',
    title: 'Озвучка',
    text: 'Естественный голос для слов. Появится позже.',
  },
];

export function SubscriptionPage() {
  const router = useRouter();

  return (
    <Screen
      belowHeader
      scrollable
      footer={
        <Button
          label="Понятно"
          variant="secondary"
          onPress={() => {
            router.back();
          }}
        />
      }
    >
      <AppText variant="heading">Доступно с подпиской</AppText>
      <AppText tone="muted">
        Чтение, словарь, перевод слов двойным тапом и занятия работают без подписки. Подписка
        открывает функции, которые тратят больше ИИ.
      </AppText>
      {FEATURES.map((feature) => (
        <Card key={feature.title}>
          <View style={styles.row}>
            <Icon name={feature.icon} tone="primary" />
            <View style={styles.text}>
              <AppText variant="title">{feature.title}</AppText>
              <AppText tone="muted">{feature.text}</AppText>
            </View>
          </View>
        </Card>
      ))}
      <Card tone="accent">
        <AppText variant="title">Скоро</AppText>
        <AppText tone="muted">
          Подписку можно будет оформить в одном из ближайших обновлений.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.md },
  text: { flex: 1, gap: SPACING.xs },
});
