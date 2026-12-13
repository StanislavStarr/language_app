import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { type Colors, MAX_FONT_SCALE, type TextVariant, useTheme } from './theme';

type Tone =
  'default' | 'muted' | 'danger' | 'onPrimary' | 'primary' | 'green' | 'amber' | 'inverse';

const TONE_COLOR: Record<Tone, keyof Colors> = {
  default: 'text',
  muted: 'textMuted',
  danger: 'danger',
  onPrimary: 'onPrimary',
  primary: 'primary',
  green: 'green',
  amber: 'amber',
  inverse: 'darkText',
};

type Props = {
  children: ReactNode;
  variant?: TextVariant;
  tone?: Tone;
};

export function AppText({ children, variant = 'body', tone = 'default' }: Props) {
  const { colors, typography } = useTheme();

  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[styles.base, typography[variant], { color: colors[TONE_COLOR[tone]] }]}
      accessibilityRole={variant === 'heading' || variant === 'title' ? 'header' : undefined}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { includeFontPadding: false },
});
