import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AudioButton } from '@/entities/lexeme';
import type { StudyItem } from '@/entities/study-session';
import { AppText, Button, SPACING } from '@/shared/ui';

type Props = {
  word: StudyItem;
  onNext: () => void;
};

export function StudyIntroduction({ word, onNext }: Props) {
  const [translationShown, setTranslationShown] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View style={styles.text}>
          <AppText variant="title">{word.text}</AppText>
          {word.ipa ? <AppText tone="muted">{word.ipa}</AppText> : null}
        </View>
        <AudioButton url={word.audio_url} label={`Произношение: ${word.text}`} compact />
      </View>
      {translationShown ? (
        <AppText>{word.translation}</AppText>
      ) : (
        <Button
          label="Показать перевод"
          variant="secondary"
          onPress={() => {
            setTranslationShown(true);
          }}
        />
      )}
      {word.definition ? <AppText>{word.definition}</AppText> : null}
      {word.example ? <AppText tone="muted">{word.example}</AppText> : null}
      <Button label="Дальше" onPress={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.md },
  heading: { alignItems: 'center', flexDirection: 'row', gap: SPACING.md },
  text: { flex: 1 },
});
