import { StyleSheet, View } from 'react-native';

import { Button, SPACING } from '@/shared/ui';

import { MAX_FONT_SIZE, MIN_FONT_SIZE } from '../lib/font-size';
import { useReaderSettingsStore } from '../model/reader-settings-store';

export function ReaderSettingsBar() {
  const fontSize = useReaderSettingsStore((state) => state.fontSize);
  const theme = useReaderSettingsStore((state) => state.theme);
  const increaseFontSize = useReaderSettingsStore((state) => state.increaseFontSize);
  const decreaseFontSize = useReaderSettingsStore((state) => state.decreaseFontSize);
  const toggleTheme = useReaderSettingsStore((state) => state.toggleTheme);

  return (
    <View style={styles.bar}>
      <Button
        label="Текст меньше"
        variant="secondary"
        disabled={fontSize <= MIN_FONT_SIZE}
        onPress={decreaseFontSize}
      />
      <Button
        label="Текст больше"
        variant="secondary"
        disabled={fontSize >= MAX_FONT_SIZE}
        onPress={increaseFontSize}
      />
      <Button
        label={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
        variant="secondary"
        onPress={toggleTheme}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});
