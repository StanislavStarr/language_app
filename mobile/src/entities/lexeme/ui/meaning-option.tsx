import { Pressable, StyleSheet } from 'react-native';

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
  const title = translations || meaning.gloss;
  const hint = [recommended ? 'Подходит к твоему предложению' : '', saved ? 'Уже в словаре' : '']
    .filter(Boolean)
    .join(' · ');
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
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderRadius: radii.r16,
          padding: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <AppText variant="button">{title}</AppText>
      {translations ? (
        <AppText variant="caption" tone="muted">
          {meaning.gloss}
        </AppText>
      ) : null}
      {hint ? (
        <AppText variant="caption" tone="primary">
          {hint}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { borderWidth: BORDER_WIDTH, minHeight: MIN_TOUCH_TARGET },
});
