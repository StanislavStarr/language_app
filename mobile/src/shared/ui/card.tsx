import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BORDER_WIDTH, type Colors, SPACING, useTheme } from './theme';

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
  lifted?: boolean;
};

export function Card({
  children,
  tone = 'default',
  onPress,
  accessibilityLabel,
  lifted = false,
}: Props) {
  const { colors, radii, spacing } = useTheme();
  const style = [
    styles.card,
    {
      backgroundColor: colors[TONE_COLORS[tone].background],
      borderColor: colors[TONE_COLORS[tone].border],
      borderRadius: radii.r16,
      padding: spacing.md,
    },
    lifted ? [styles.lifted, { shadowColor: colors.text }] : null,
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

const LIFT_SHADOW_OPACITY = 0.28;
const LIFT_SHADOW_RADIUS = SPACING.md;
const LIFT_SHADOW_OFFSET = SPACING.sm;
const LIFT_ELEVATION = SPACING.md;

const styles = StyleSheet.create({
  card: { borderWidth: BORDER_WIDTH, marginBottom: SPACING.md },
  lifted: {
    shadowOpacity: LIFT_SHADOW_OPACITY,
    shadowRadius: LIFT_SHADOW_RADIUS,
    shadowOffset: { width: 0, height: LIFT_SHADOW_OFFSET },
    elevation: LIFT_ELEVATION,
  },
});
