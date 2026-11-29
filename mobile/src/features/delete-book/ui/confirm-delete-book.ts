import { Alert } from 'react-native';

export function confirmDeleteBook(title: string, onConfirm: () => void): void {
  Alert.alert(
    'Удалить книгу?',
    `Книга «${title}» будет удалена вместе с вопросами к ней. Слова в словаре останутся.`,
    [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: onConfirm },
    ],
  );
}
