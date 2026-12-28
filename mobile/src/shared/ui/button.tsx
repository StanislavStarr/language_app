import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { type Colors, CONTROL_HEIGHT, PRESSED_SCALE, useTheme } from './theme';

export type ButtonVariant =
  'primary' | 'secondary' | 'destructive' | 'success' | 'link' | 'destructiveLink';

type Tone = 'onPrimary' | 'primary' | 'green' | 'muted' | 'danger';

type Look = { background: keyof Colors | null; tone: Tone };

const LOOK: Record<ButtonVariant, Look> = {
  primary: { background: 'primary', tone: 'onPrimary' },
  secondary: { background: 'primarySoft', tone: 'primary' },
  destructive: { background: 'danger', tone: 'onPrimary' },
  success: { background: 'greenSoft', tone: 'green' },
  link: { background: null, tone: 'primary' },
  destructiveLink: { background: null, tone: 'danger' },
};

const DISABLED_LOOK: Look = { background: 'disabled', tone: 'muted' };

const SPINNER_COLOR: Record<Tone, keyof Colors> = {
  onPrimary: 'onPrimary',
  primary: 'primary',
  green: 'green',
  muted: 'textMuted',
  danger: 'danger',
};

const ICON_TONE: Record<Tone, ComponentProps<typeof Icon>['tone']> = {
  onPrimary: 'onPrimary',
  primary: 'primary',
  green: 'green',
  muted: 'textMuted',
  danger: 'danger',
};

type Props = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  statusIcon?: IconName;
  selected?: boolean;
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  statusIcon,
  selected,
  accessibilityLabel,
}: Props) {
  const { colors, radii, spacing } = useTheme();
  const inactive = disabled || loading;
  const look = disabled && LOOK[variant].background !== null ? DISABLED_LOOK : LOOK[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading, selected }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: look.background ? colors[look.background] : 'transparent',
          borderRadius: radii.r16,
          paddingHorizontal: spacing.lg,
        },
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[SPINNER_COLOR[look.tone]]} />
      ) : statusIcon !== undefined ? (
        <Icon name={statusIcon} tone={ICON_TONE[look.tone]} />
      ) : (
        <AppText variant="button" tone={disabled && look.background === null ? 'muted' : look.tone}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: CONTROL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: PRESSED_SCALE }] },
});
