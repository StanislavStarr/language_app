import { InputAccessoryView, Keyboard, Platform, StyleSheet, View } from 'react-native';

import { Button, SPACING, useTheme } from '@/shared/ui';

import { useKeyboardVisible } from '../lib/use-keyboard-visible';

export const KEYBOARD_ACCESSORY_ID = 'ask-book-keyboard-accessory';
const LABEL = 'Свернуть клавиатуру';

function dismiss() {
  Keyboard.dismiss();
}

function AccessoryBar() {
  const { colors } = useTheme();

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Button label={LABEL} variant="secondary" onPress={dismiss} />
    </View>
  );
}

export function KeyboardDismiss() {
  const keyboardVisible = useKeyboardVisible();

  if (Platform.OS === 'ios') {
    return (
      <InputAccessoryView nativeID={KEYBOARD_ACCESSORY_ID}>
        <AccessoryBar />
      </InputAccessoryView>
    );
  }
  return keyboardVisible ? <Button label={LABEL} variant="secondary" onPress={dismiss} /> : null;
}

const styles = StyleSheet.create({
  bar: { alignItems: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth, padding: SPACING.sm },
});
