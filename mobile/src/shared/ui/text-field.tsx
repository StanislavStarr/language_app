import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from './app-text';
import { BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from './theme';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  plainInput?: boolean;
  numeric?: boolean;
  inputAccessoryViewID?: string;
};

export function TextField({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  multiline = false,
  maxLength,
  autoFocus,
  onSubmitEditing,
  plainInput = false,
  numeric = false,
  inputAccessoryViewID,
}: Props) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <View style={styles.field}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        multiline={multiline}
        maxLength={maxLength}
        autoFocus={autoFocus}
        onSubmitEditing={onSubmitEditing}
        autoCorrect={!plainInput}
        spellCheck={!plainInput}
        autoCapitalize={plainInput ? 'none' : undefined}
        keyboardType={numeric ? 'number-pad' : 'default'}
        inputAccessoryViewID={inputAccessoryViewID}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          multiline && styles.multiline,
          typography.body,
          {
            color: colors.text,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radii.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      />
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

const styles = StyleSheet.create({
  field: { gap: SPACING.xs },
  input: { minHeight: MIN_TOUCH_TARGET, borderWidth: BORDER_WIDTH },
  multiline: { minHeight: MIN_TOUCH_TARGET * 2, textAlignVertical: 'top' },
});
