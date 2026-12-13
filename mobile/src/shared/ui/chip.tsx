import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { BORDER_WIDTH, useTheme } from './theme';

const CHIP_HEIGHT = 34;

type Palette = {
  background: 'surface' | 'primarySoft' | 'primary' | 'greenSoft';
  border: 'border' | 'primarySoft' | 'primary' | 'greenSoft';
  tone: 'default' | 'primary' | 'onPrimary' | 'green';
};

function chipPalette(selected: boolean, soft: boolean, success: boolean): Palette {
  if (success) {
    return { background: 'greenSoft', border: 'greenSoft', tone: 'green' };
  }
  if (!selected) {
    return { background: 'surface', border: 'border', tone: 'default' };
  }
  return soft
    ? { background: 'primarySoft', border: 'primarySoft', tone: 'primary' }
    : { background: 'primary', border: 'primary', tone: 'onPrimary' };
}

type Props = {
  label: string;
  selected?: boolean;
  soft?: boolean;
  success?: boolean;
  onPress?: () => void;
};

export function Chip({ label, selected = false, soft = false, success = false, onPress }: Props) {
  const { colors, radii, spacing } = useTheme();
  const palette = chipPalette(selected, soft, success);
  const style = [
    styles.chip,
    {
      backgroundColor: colors[palette.background],
      borderColor: colors[palette.border],
      borderRadius: radii.r32,
      paddingHorizontal: spacing.s12,
    },
  ];
  const text = (
    <AppText variant="label" tone={palette.tone}>
      {label}
    </AppText>
  );

  if (!onPress) {
    return <View style={style}>{text}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={spacing.sm}
      onPress={onPress}
      style={style}
    >
      {text}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: CHIP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    borderWidth: BORDER_WIDTH,
  },
});
