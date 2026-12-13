import { StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, SPACING } from '@/shared/ui';

import { ReaderSettingsBar } from './reader-settings-bar';

type Props = {
  onClose: () => void;
};

export function ReaderSettingsSheet({ onClose }: Props) {
  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.content}>
        <AppText variant="title">Настройки чтения</AppText>
        <ReaderSettingsBar />
        <Button label="Закрыть" variant="secondary" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ content: { gap: SPACING.md } });
