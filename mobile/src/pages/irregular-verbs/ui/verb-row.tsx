import { StyleSheet, View } from 'react-native';

import type { StudyVerb } from '@/entities/study-session';
import { AppText, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

type Props = {
  verb: StudyVerb;
};

export function VerbRow({ verb }: Props) {
  const { colors } = useTheme();

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <AppText variant="caption" tone="muted">
        {verb.translation}
      </AppText>
      <View style={styles.forms}>
        <View style={styles.form}>
          <AppText>{verb.base}</AppText>
        </View>
        <View style={styles.form}>
          <AppText>{verb.past_simple}</AppText>
        </View>
        <View style={styles.form}>
          <AppText>{verb.past_participle}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: SPACING.xs,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: SPACING.sm,
  },
  forms: { flexDirection: 'row', gap: SPACING.sm },
  form: { flex: 1 },
});
