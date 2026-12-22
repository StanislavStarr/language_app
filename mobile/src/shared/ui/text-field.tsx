import { type Ref, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from 'react-native';

import { AppText } from './app-text';
import {
  BORDER_WIDTH,
  CONTROL_HEIGHT,
  FOCUSED_BORDER_WIDTH,
  MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  SPACING,
  useTheme,
} from './theme';

export type AutofillKind = 'email' | 'password' | 'new-password' | 'one-time-code';

type AutofillProps = Pick<TextInputProps, 'textContentType' | 'autoComplete' | 'keyboardType'>;

const AUTOFILL: Record<AutofillKind, AutofillProps> = {
  email: { textContentType: 'emailAddress', autoComplete: 'email', keyboardType: 'email-address' },
  password: { textContentType: 'password', autoComplete: 'password' },
  'new-password': { textContentType: 'newPassword', autoComplete: 'new-password' },
  'one-time-code': {
    textContentType: 'oneTimeCode',
    autoComplete: 'one-time-code',
    keyboardType: 'number-pad',
  },
};

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  needsReview?: boolean;
  password?: boolean;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  plainInput?: boolean;
  numeric?: boolean;
  inputAccessoryViewID?: string;
  labelHidden?: boolean;
  inputRef?: Ref<TextInputInstance>;
  returnKeyType?: 'next' | 'done';
  autofill?: AutofillKind;
};

export function TextField({
  label,
  value,
  onChangeText,
  error,
  needsReview = false,
  password = false,
  placeholder,
  multiline = false,
  maxLength,
  autoFocus,
  onSubmitEditing,
  plainInput = false,
  numeric = false,
  inputAccessoryViewID,
  labelHidden = false,
  inputRef,
  returnKeyType,
  autofill,
}: Props) {
  const { colors, radii, spacing, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderColor = error
    ? colors.danger
    : needsReview
      ? colors.amber
      : focused
        ? colors.primary
        : colors.border;
  const autofillProps = autofill === undefined ? undefined : AUTOFILL[autofill];
  const plain = plainInput || autofill !== undefined;
  const highlighted = focused || needsReview || Boolean(error);

  return (
    <View style={styles.field}>
      {labelHidden ? null : (
        <AppText variant="label" tone="muted">
          {label}
        </AppText>
      )}
      <View
        style={[
          styles.box,
          multiline && styles.multiline,
          {
            backgroundColor: colors.surface,
            borderColor,
            borderWidth: highlighted ? FOCUSED_BORDER_WIDTH : BORDER_WIDTH,
            borderRadius: radii.r16,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          returnKeyType={returnKeyType}
          accessibilityLabel={label}
          accessibilityHint={needsReview ? 'Нужна проверка' : undefined}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          placeholder={placeholder}
          multiline={multiline}
          maxLength={maxLength}
          autoFocus={autoFocus}
          onSubmitEditing={onSubmitEditing}
          secureTextEntry={password && !revealed}
          autoCorrect={!plain && !password}
          spellCheck={!plain && !password}
          autoCapitalize={plain || password ? 'none' : undefined}
          textContentType={autofillProps?.textContentType}
          autoComplete={autofillProps?.autoComplete}
          keyboardType={numeric ? 'number-pad' : (autofillProps?.keyboardType ?? 'default')}
          inputAccessoryViewID={inputAccessoryViewID}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            typography.body,
            { color: colors.text },
          ]}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Скрыть пароль' : 'Показать пароль'}
            style={styles.reveal}
            onPress={() => {
              setRevealed((current) => !current);
            }}
          >
            <AppText variant="label" tone="primary">
              {revealed ? 'Скрыть' : 'Показать'}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="caption" tone="danger">
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const MULTILINE_MAX_HEIGHT = CONTROL_HEIGHT * 2;

const styles = StyleSheet.create({
  field: { gap: SPACING.xs },
  box: { minHeight: CONTROL_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  reveal: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
  input: { flex: 1, paddingVertical: SPACING.sm },
  multiline: { minHeight: CONTROL_HEIGHT * 2, alignItems: 'stretch' },
  multilineInput: {
    alignSelf: 'stretch',
    maxHeight: MULTILINE_MAX_HEIGHT,
    textAlignVertical: 'top',
  },
});
