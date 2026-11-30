import { StyleSheet, View } from 'react-native';

import type { StudyVerb } from '@/entities/study-session';
import { AppText, Button, SPACING } from '@/shared/ui';

import { VerbFormRow } from './verb-form-row';

type Props = {
  verb: StudyVerb;
  onNext: () => void;
};

export function StudyVerbIntroduction({ verb, onNext }: Props) {
  return (
    <View style={styles.container}>
      <AppText tone="muted">{verb.translation}</AppText>
      <VerbFormRow title="Base" form={verb.base} audioUrl={verb.base_audio_url} />
      <VerbFormRow
        title="Past Simple"
        form={verb.past_simple}
        audioUrl={verb.past_simple_audio_url}
      />
      <VerbFormRow
        title="Past Participle"
        form={verb.past_participle}
        audioUrl={verb.past_participle_audio_url}
      />
      <Button label="Дальше" onPress={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({ container: { gap: SPACING.md } });
