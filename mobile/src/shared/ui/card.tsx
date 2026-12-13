import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BORDER_WIDTH, type Colors, useTheme } from './theme';

export type CardTone = 'default' | 'accent' | 'success' | 'warning';

const TONE_COLORS: Record<CardTone, { background: keyof Colors; border: keyof Colors }> = {
  default: { background: 'surface', border: 'border' },
  accent: { background: 'primarySoft', border: 'primarySoft' },
  success: { background: 'greenSoft', border: 'green' },
  warning: { background: 'amberSoft', border: 'amberSoft' },
};

type Props = {
  children: ReactNode;
  tone?: CardTone;
  onPress?: () => void;
  accessibilityLabel?: string;
};

export function Card({ children, tone = 'default', onPress, accessibilityLabel }: Props) {
  const { colors, radii, spacing } = useTheme();
  const style = [
    styles.card,
    {
      backgroundColor: colors[TONE_COLORS[tone].background],
      borderColor: colors[TONE_COLORS[tone].border],
      borderRadius: radii.r16,
      padding: spacing.md,
    },
  ];

  if (!onPress) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={style}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: BORDER_WIDTH },
});
