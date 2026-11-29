import { StyleSheet, View } from 'react-native';

import { Button, SPACING } from '@/shared/ui';

type Props = {
  chapterIndex: number;
  chapterCount: number;
  onSelectChapter: (chapterIndex: number) => void;
};

export function ChapterFooter({ chapterIndex, chapterCount, onSelectChapter }: Props) {
  return (
    <View style={styles.footer}>
      {chapterIndex > 0 ? (
        <Button
          label="Предыдущая глава"
          variant="secondary"
          onPress={() => {
            onSelectChapter(chapterIndex - 1);
          }}
        />
      ) : null}
      {chapterIndex < chapterCount - 1 ? (
        <Button
          label="Следующая глава"
          onPress={() => {
            onSelectChapter(chapterIndex + 1);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: SPACING.sm, paddingVertical: SPACING.lg },
});
