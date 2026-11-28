import { Alert } from 'react-native';

export function confirmDeleteWord(word: string, onConfirm: () => void): void {
  Alert.alert('Удалить слово?', `«${word}» будет удалено из словаря и всех тем.`, [
    { text: 'Отмена', style: 'cancel' },
    { text: 'Удалить', style: 'destructive', onPress: onConfirm },
  ]);
}
