import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { BORDER_WIDTH, MIN_TOUCH_TARGET, SPACING, useTheme } from './theme';

export type SegmentOption<Value extends string> = {
  value: Value;
  label: string;
  accessibilityLabel?: string;
};

type Props<Value extends string> = {
  title: string;
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
};

export function Segmented<Value extends string>({ title, options, value, onChange }: Props<Value>) {
  const { colors, radii } = useTheme();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected }}
            onPress={() => {
              onChange(option.value);
            }}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surface,
                borderColor: selected ? colors.primarySoft : colors.border,
                borderRadius: radii.r16,
              },
            ]}
          >
            <AppText variant="label" tone={selected ? 'primary' : 'default'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.sm },
  option: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    flex: 1,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET + SPACING.sm,
  },
});
