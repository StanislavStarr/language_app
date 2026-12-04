import { Alert } from 'react-native';

export function confirmAbandonStudy(onConfirm: () => void): void {
  Alert.alert('Прекратить урок?', 'Прогресс этого урока будет потерян.', [
    { text: 'Отмена', style: 'cancel' },
    { text: 'Прекратить', style: 'destructive', onPress: onConfirm },
  ]);
}
