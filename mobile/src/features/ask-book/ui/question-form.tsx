import { StyleSheet, View } from 'react-native';

import { AppText, SPACING, TextField } from '@/shared/ui';

import { QUESTION_MAX_LENGTH } from '../config/limits';
import { KEYBOARD_ACCESSORY_ID, KeyboardDismiss } from './keyboard-dismiss';

type Props = {
  value: string;
  onChange: (text: string) => void;
};

export function QuestionForm({ value, onChange }: Props) {
  return (
    <View style={styles.form}>
      <TextField
        label="Твой вопрос"
        value={value}
        onChangeText={onChange}
        placeholder="Напиши свой вопрос о книге"
        maxLength={QUESTION_MAX_LENGTH}
        multiline
        inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
      />
      <KeyboardDismiss />
      <AppText variant="caption" tone="muted">
        {`${String(value.length)} / ${String(QUESTION_MAX_LENGTH)}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: SPACING.xs } });
