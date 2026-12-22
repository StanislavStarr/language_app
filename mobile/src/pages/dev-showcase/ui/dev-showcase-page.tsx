import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  type ButtonVariant,
  Card,
  Chip,
  Feedback,
  Icon,
  OptionList,
  ProgressBar,
  Screen,
  SPACING,
  TextField,
} from '@/shared/ui';

const BUTTON_VARIANTS: readonly ButtonVariant[] = [
  'primary',
  'secondary',
  'success',
  'destructive',
  'link',
];

const LEVELS = [
  { value: 'a2', label: 'A2', hint: 'Элементарный' },
  { value: 'b1', label: 'B1', hint: 'Средний' },
] as const;

const NOOP = () => undefined;

export function DevShowcasePage() {
  const [level, setLevel] = useState<(typeof LEVELS)[number]['value']>('a2');
  const [text, setText] = useState('bring');
  const router = useRouter();

  return (
    <Screen scrollable>
      <AppText variant="heading">Компоненты</AppText>
      <Button
        label="Экраны входа"
        variant="secondary"
        onPress={() => {
          router.push('/dev-auth');
        }}
      />
      <AppText variant="title">Кнопки</AppText>
      {BUTTON_VARIANTS.map((variant) => (
        <Button key={variant} label={variant} variant={variant} onPress={NOOP} />
      ))}
      <Button label="disabled" onPress={NOOP} disabled />
      <Button label="loading" onPress={NOOP} loading />
      <AppText variant="title">Поля</AppText>
      <TextField label="Default" value="" onChangeText={setText} placeholder="Слово или перевод" />
      <TextField label="Needs review" value={text} onChangeText={setText} needsReview />
      <TextField label="Error" value={text} onChangeText={setText} error="Проверьте ответ" />
      <TextField label="Пароль" value="password" onChangeText={setText} password />
      <AppText variant="title">Выбор</AppText>
      <OptionList title="Уровень" options={LEVELS} value={level} onChange={setLevel} />
      <AppText variant="title">Чипы и прогресс</AppText>
      <View style={styles.row}>
        <Chip label="Все · 42" selected onPress={NOOP} />
        <Chip label="Темы" onPress={NOOP} />
        <Chip label="EN · A2" />
      </View>
      <ProgressBar value={0.34} accessibilityLabel="Прочитано 34%" />
      <AppText variant="title">Карточки</AppText>
      <Card>
        <AppText variant="button">default</AppText>
      </Card>
      <Card tone="accent">
        <AppText variant="button">accent</AppText>
      </Card>
      <Card tone="success">
        <AppText variant="button">success</AppText>
      </Card>
      <AppText variant="title">Иконки</AppText>
      <View style={styles.row}>
        <Icon name="book-outline" />
        <Icon name="bookmark-outline" tone="primary" />
        <Icon name="trash-outline" tone="danger" />
      </View>
      <AppText variant="title">Состояния</AppText>
      <Feedback kind="loading" title="Готовим ответ" message="Это может занять немного времени." />
      <Feedback kind="empty" title="Пока пусто" message="Пояснение и доступное действие." />
      <Feedback kind="error" title="Не удалось загрузить" actionLabel="Повторить" onAction={NOOP} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.sm },
});
