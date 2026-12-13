import { StyleSheet, View } from 'react-native';

import { AppText, Button, SPACING, TextField, useTheme } from '@/shared/ui';

import { QUESTION_MAX_LENGTH } from '../config/limits';
import { KEYBOARD_ACCESSORY_ID, KeyboardDismiss } from './keyboard-dismiss';

type Props = {
  value: string;
  busy: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
  onCancel: () => void;
};

export function QuestionBar({ value, busy, onChange, onSend, onCancel }: Props) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderRadius: radii.r24, padding: spacing.md },
      ]}
    >
      {busy ? (
        <AppText variant="caption" tone="muted">
          Вопрос отправлен
        </AppText>
      ) : (
        <TextField
          label="Вопрос по прочитанной части"
          labelHidden
          value={value}
          onChangeText={onChange}
          placeholder="Спроси о героях или событиях…"
          maxLength={QUESTION_MAX_LENGTH}
          multiline
          inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
        />
      )}
      {busy ? null : <KeyboardDismiss />}
      {busy ? (
        <Button label="Отменить" variant="secondary" onPress={onCancel} />
      ) : (
        <Button label="Отправить вопрос" disabled={value.trim() === ''} onPress={onSend} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ bar: { gap: SPACING.sm } });
