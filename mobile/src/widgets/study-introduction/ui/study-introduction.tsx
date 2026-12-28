import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AudioButton } from '@/entities/lexeme';
import type { StudyItem } from '@/entities/study-session';
import { AppText, Button, Card, PinnedLayout, SPACING } from '@/shared/ui';

type Props = {
  word: StudyItem;
  onNext: () => void;
};

export function StudyIntroduction({ word, onNext }: Props) {
  const [translationShown, setTranslationShown] = useState(false);

  const content = (
    <Card>
      <View style={styles.card}>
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
        {word.example ? (
          <AppText variant="reader" tone="muted">{`“${word.example}”`}</AppText>
        ) : null}
        {translationShown ? (
          <AppText variant="title">{word.translation}</AppText>
        ) : (
          <Button
            label="Показать перевод"
            variant="secondary"
            onPress={() => {
              setTranslationShown(true);
            }}
          />
        )}
      </View>
    </Card>
  );
  const actions = <Button label="Следующее слово" onPress={onNext} />;

  return <PinnedLayout content={content} actions={actions} />;
}

const styles = StyleSheet.create({
  card: { gap: SPACING.md },
});
