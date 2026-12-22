import * as Clipboard from 'expo-clipboard';
import { StyleSheet, View } from 'react-native';

import { showNotice } from '@/shared/lib';
import { AppText, Button, Card, SPACING } from '@/shared/ui';

type Props = {
  password: string;
};

export function GeneratedPasswordCard({ password }: Props) {
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(password);
      showNotice({ message: 'Пароль скопирован' });
    } catch {
      showNotice({ message: 'Не удалось скопировать пароль. Выдели его и скопируй вручную.' });
    }
  };

  return (
    <Card>
      <View style={styles.content}>
        <AppText variant="label" tone="muted">
          Твой новый пароль
        </AppText>
        <AppText variant="title">{password}</AppText>
        <AppText variant="caption" tone="muted">
          Сохрани его в менеджере паролей: он понадобится при входе.
        </AppText>
        <Button label="Скопировать" variant="secondary" onPress={copy} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ content: { gap: SPACING.sm } });
