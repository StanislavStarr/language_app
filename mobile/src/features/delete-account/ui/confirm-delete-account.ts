import { Alert } from 'react-native';

export function confirmDeleteAccount(onConfirm: () => void): void {
  Alert.alert(
    'Удалить все данные?',
    'Книги, слова, темы, занятия и вопросы будут удалены без возможности восстановления. Приложение начнёт с чистого аккаунта.',
    [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: onConfirm },
    ],
  );
}
