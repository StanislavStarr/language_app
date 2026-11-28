import { Alert } from 'react-native';

export function confirmDeleteCollection(name: string, onConfirm: () => void): void {
  Alert.alert('Удалить тему?', `Тема «${name}» будет удалена. Слова останутся в словаре.`, [
    { text: 'Отмена', style: 'cancel' },
    { text: 'Удалить', style: 'destructive', onPress: onConfirm },
  ]);
}
