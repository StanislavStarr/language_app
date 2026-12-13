import { StyleSheet, View } from 'react-native';

import { AudioButton } from '@/entities/lexeme';
import { AppText, Card, SPACING } from '@/shared/ui';

type Props = {
  title: string;
  form: string;
  audioUrl: string | null;
};

export function VerbFormRow({ title, form, audioUrl }: Props) {
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="caption" tone="muted">
            {title}
          </AppText>
          <AppText variant="heading">{form}</AppText>
        </View>
        {audioUrl === null ? (
          <AppText variant="caption" tone="muted">
            Аудио пока нет
          </AppText>
        ) : (
          <AudioButton url={audioUrl} label={`Произношение: ${form}`} title="Слушать" />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: SPACING.md },
  text: { flex: 1 },
});
