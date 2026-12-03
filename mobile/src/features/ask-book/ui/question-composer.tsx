import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, SPACING, TextField } from '@/shared/ui';

import { QUESTION_MAX_LENGTH } from '../config/limits';
import { KEYBOARD_ACCESSORY_ID, KeyboardDismiss } from './keyboard-dismiss';

type Props = {
  busy: boolean;
  onSubmit: (question: string) => Promise<boolean>;
};

export function QuestionComposer({ busy, onSubmit }: Props) {
  const [text, setText] = useState('');
  const question = text.trim();

  return (
    <View style={styles.composer}>
      <TextField
        label="Вопрос по прочитанной части"
        value={text}
        onChangeText={setText}
        maxLength={QUESTION_MAX_LENGTH}
        multiline
        inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
      />
      <KeyboardDismiss />
      <AppText variant="caption" tone="muted">
        {`${text.length} / ${QUESTION_MAX_LENGTH}`}
      </AppText>
      <Button
        label="Спросить"
        loading={busy}
        disabled={question === ''}
        onPress={() => {
          void onSubmit(question).then((sent) => {
            if (sent) {
              setText('');
            }
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { gap: SPACING.sm },
});
