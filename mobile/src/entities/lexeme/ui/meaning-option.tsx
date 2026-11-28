import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BORDER_WIDTH, MIN_TOUCH_TARGET, useTheme } from '@/shared/ui';

import { PART_OF_SPEECH_LABEL } from '../config/part-of-speech-labels';
import type { Meaning } from '../model/types';

type Props = {
  meaning: Meaning;
  selected?: boolean;
  recommended?: boolean;
  saved?: boolean;
  onPress?: (meaning: Meaning) => void;
};

export function MeaningOption({
  meaning,
  selected = false,
  recommended = false,
  saved = false,
  onPress,
}: Props) {
  const { colors, radii, spacing } = useTheme();
  const translations = meaning.translations.join(', ');
  const label = [
    PART_OF_SPEECH_LABEL[meaning.part_of_speech],
    translations,
    meaning.gloss,
    recommended ? 'подходит к контексту' : '',
    saved ? 'уже в словаре' : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: onPress === undefined }}
      disabled={onPress === undefined}
      onPress={() => {
        onPress?.(meaning);
      }}
      style={[
        styles.option,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.surface : colors.background,
          borderRadius: radii.md,
          padding: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <View style={styles.header}>
        <AppText variant="caption" tone="muted">
          {PART_OF_SPEECH_LABEL[meaning.part_of_speech]}
        </AppText>
        {recommended ? (
          <AppText variant="caption" tone="muted">
            Подходит к контексту
          </AppText>
        ) : null}
        {saved ? (
          <AppText variant="caption" tone="muted">
            Уже в словаре
          </AppText>
        ) : null}
      </View>
      {translations ? <AppText>{translations}</AppText> : null}
      <AppText variant="caption" tone="muted">
        {meaning.gloss}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { borderWidth: BORDER_WIDTH, minHeight: MIN_TOUCH_TARGET },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
});
