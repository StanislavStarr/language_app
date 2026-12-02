import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AnswerLanguage } from '@/entities/user';
import { AppText, Button, SPACING, TextField } from '@/shared/ui';

import { QUESTION_MAX_LENGTH } from '../config/limits';
import { KEYBOARD_ACCESSORY_ID, KeyboardDismiss } from './keyboard-dismiss';

type Props = {
  defaultLanguage: AnswerLanguage;
  busy: boolean;
  onSubmit: (question: string, language: AnswerLanguage) => Promise<boolean>;
};

export function QuestionComposer({ defaultLanguage, busy, onSubmit }: Props) {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState(defaultLanguage);
  const question = text.trim();

  return (
    <View style={styles.composer}>
      <View style={styles.languages}>
        <View style={styles.language}>
          <Button
            label="Simple English"
            variant={language === 'en_simple' ? 'primary' : 'secondary'}
            selected={language === 'en_simple'}
            onPress={() => {
              setLanguage('en_simple');
            }}
          />
        </View>
        <View style={styles.language}>
          <Button
            label="Русский"
            variant={language === 'ru' ? 'primary' : 'secondary'}
            selected={language === 'ru'}
            onPress={() => {
              setLanguage('ru');
            }}
          />
        </View>
      </View>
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
          void onSubmit(question, language).then((sent) => {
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
  languages: { flexDirection: 'row', gap: SPACING.sm },
  language: { flex: 1 },
});
