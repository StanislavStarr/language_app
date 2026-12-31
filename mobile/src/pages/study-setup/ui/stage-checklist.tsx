import { Pressable, StyleSheet, View } from 'react-native';

import { STUDY_STAGE_LABEL } from '@/entities/study-session';
import { AppText, BORDER_WIDTH, DISABLED_OPACITY, Icon, SPACING, useTheme } from '@/shared/ui';

import { WORD_MECHANICS, type WordMechanic } from '../config/word-mechanics';

type Props = {
  selected: readonly WordMechanic[];
  onToggle: (mechanic: WordMechanic) => void;
};

type RowProps = {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onPress?: () => void;
};

function StageRow({ label, checked, disabled = false, onPress }: RowProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: checked ? colors.primarySoft : colors.surface,
          borderColor: checked ? colors.primary : colors.border,
          borderRadius: radii.r16,
          padding: spacing.md,
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
      ]}
    >
      <Icon
        name={checked ? 'checkbox' : 'square-outline'}
        tone={checked ? 'primary' : 'textMuted'}
      />
      <AppText variant="button">{label}</AppText>
    </Pressable>
  );
}

export function StageChecklist({ selected, onToggle }: Props) {
  return (
    <View style={styles.list}>
      <AppText variant="title">Что будет в занятии</AppText>
      <StageRow label={STUDY_STAGE_LABEL.introduction} checked disabled />
      {WORD_MECHANICS.map((mechanic) => (
        <StageRow
          key={mechanic}
          label={STUDY_STAGE_LABEL[mechanic]}
          checked={selected.includes(mechanic)}
          onPress={() => {
            onToggle(mechanic);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.sm },
  row: { alignItems: 'center', borderWidth: BORDER_WIDTH, flexDirection: 'row', gap: SPACING.sm },
});
