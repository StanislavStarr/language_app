import { StyleSheet, View } from 'react-native';

import { AudioButton } from '@/entities/lexeme';
import type { StudyItem } from '@/entities/study-session';
import { AppText, Card, SPACING } from '@/shared/ui';

type Props = {
  word: StudyItem;
  correct: boolean;
};

export function VanishResult({ word, correct }: Props) {
  return (
    <Card>
      <View style={styles.card} accessibilityLiveRegion="polite">
        <AppText variant="label" tone={correct ? 'green' : 'danger'}>
          {correct ? 'Верно' : 'Пропало другое слово'}
        </AppText>
        <AppText variant="heading">{word.text}</AppText>
        {word.ipa ? (
          <AppText variant="caption" tone="muted">
            {word.ipa}
          </AppText>
        ) : null}
        <AudioButton
          url={word.audio_url}
          text={word.text}
          label={`Произношение: ${word.text}`}
          title="Послушать"
        />
        {word.definition ? <AppText>{word.definition}</AppText> : null}
        <AppText variant="title">{word.translation}</AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.md },
});
