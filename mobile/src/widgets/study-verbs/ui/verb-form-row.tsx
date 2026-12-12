import { StyleSheet, View } from 'react-native';

import { AudioButton } from '@/entities/lexeme';
import { AppText, SPACING } from '@/shared/ui';

type Props = {
  title: string;
  form: string;
  audioUrl: string | null;
};

export function VerbFormRow({ title, form, audioUrl }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText variant="caption" tone="muted">
          {title}
        </AppText>
        <AppText variant="title">{form}</AppText>
      </View>
      <AudioButton url={audioUrl} label={`Произношение: ${form}`} compact />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: SPACING.md },
  text: { flex: 1 },
});
