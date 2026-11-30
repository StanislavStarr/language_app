import { StyleSheet, View } from 'react-native';

import { AppText, Button, SPACING } from '@/shared/ui';

type Props = {
  studiedCount: number;
  onDone: () => void;
};

export function StudySummary({ studiedCount, onDone }: Props) {
  return (
    <View style={styles.container}>
      <AppText variant="title">Занятие завершено</AppText>
      <AppText>{`Пройдено слов: ${String(studiedCount)}`}</AppText>
      <Button label="Готово" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({ container: { gap: SPACING.md } });
