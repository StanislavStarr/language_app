import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { BORDER_WIDTH, useTheme } from './theme';

const CHIP_HEIGHT = 34;

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
};

export function Chip({ label, selected = false, onPress }: Props) {
  const { colors, radii, spacing } = useTheme();
  const style = [
    styles.chip,
    {
      backgroundColor: selected ? colors.primary : colors.surface,
      borderColor: selected ? colors.primary : colors.border,
      borderRadius: radii.r32,
      paddingHorizontal: spacing.s12,
    },
  ];
  const text = (
    <AppText variant="label" tone={selected ? 'onPrimary' : 'default'}>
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
