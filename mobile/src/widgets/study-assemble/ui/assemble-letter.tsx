import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

type Props = {
  char: string;
  onPress: () => void;
};

export function AssembleLetter({ char, onPress }: Props) {
  const { colors, radii } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Буква ${char}`}
      onPress={onPress}
      style={[
        styles.letter,
        { borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radii.md },
      ]}
    >
      <AppText variant="button">{char}</AppText>
    </Pressable>
  );
}

export function AssembleLetterSlot() {
  return (
    <View
      testID="assemble-letter-slot"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.letter}
    />
  );
}

const styles = StyleSheet.create({
  letter: {
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    borderColor: 'transparent',
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
  },
});
