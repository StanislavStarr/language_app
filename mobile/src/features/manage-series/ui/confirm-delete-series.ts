import { Alert } from 'react-native';

export function confirmDeleteSeries(title: string, onConfirm: () => void): void {
  Alert.alert(
    'Удалить серию?',
    `Серия «${title}» будет удалена. Книги и вопросы к ним останутся.`,
    [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: onConfirm },
    ],
  );
}
