import { StyleSheet, View } from 'react-native';

import { AudioButton } from '@/entities/lexeme';
import type { StudyVerb } from '@/entities/study-session';
import { AppText, MIN_TOUCH_TARGET, SPACING, useTheme } from '@/shared/ui';

type Props = {
  verb: StudyVerb;
};

function Form({ form, audioUrl }: { form: string; audioUrl: string | null }) {
  return (
    <View style={styles.form}>
      <AppText>{form}</AppText>
      <AudioButton url={audioUrl} label={`Произношение: ${form}`} />
    </View>
  );
}

export function VerbRow({ verb }: Props) {
  const { colors } = useTheme();

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <AppText variant="caption" tone="muted">
        {verb.translation}
      </AppText>
      <View style={styles.forms}>
        <Form form={verb.base} audioUrl={verb.base_audio_url} />
        <Form form={verb.past_simple} audioUrl={verb.past_simple_audio_url} />
        <Form form={verb.past_participle} audioUrl={verb.past_participle_audio_url} />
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
  form: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: SPACING.xs },
});
