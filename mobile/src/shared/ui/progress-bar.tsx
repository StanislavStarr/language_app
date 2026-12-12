import { StyleSheet, View } from 'react-native';

import { useTheme } from './theme';

const BAR_HEIGHT = 6;
const FULL_PERCENT = 100;

type Props = {
  value: number;
  accessibilityLabel: string;
};

export function ProgressBar({ value, accessibilityLabel }: Props) {
  const { colors, radii } = useTheme();
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * FULL_PERCENT);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: FULL_PERCENT, now: percent }}
      style={[styles.track, { backgroundColor: colors.disabled, borderRadius: radii.r32 }]}
    >
      <View
        style={[
          styles.fill,
          { width: `${percent}%`, backgroundColor: colors.primary, borderRadius: radii.r32 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: BAR_HEIGHT, overflow: 'hidden' },
  fill: { height: BAR_HEIGHT },
});
