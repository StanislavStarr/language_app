import { Stack } from 'expo-router';

import { isOnboardingCompleted, useCurrentUser } from '@/entities/user';

export function RootNavigator() {
  const { data: user } = useCurrentUser();
  const onboardingCompleted = user !== undefined && isOnboardingCompleted(user);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={onboardingCompleted}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="collection/[collectionId]"
          options={{ headerShown: true, title: 'Тема', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="collection/all"
          options={{ headerShown: true, title: 'Все слова', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="add-word"
          options={{ headerShown: true, title: 'Добавить слово', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="books/[bookId]/read"
          options={{ headerShown: true, title: 'Чтение', headerBackTitle: 'Библиотека' }}
        />
        <Stack.Screen
          name="irregular-verbs"
          options={{ headerShown: true, title: 'Неправильные глаголы', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="study/setup"
          options={{ headerShown: true, title: 'Занятие', headerBackTitle: 'Назад' }}
        />
        <Stack.Screen
          name="study/[sessionId]"
          options={{ headerShown: true, title: 'Занятие', headerBackTitle: 'Назад' }}
        />
        <Stack.Screen
          name="word/[itemId]"
          options={{ headerShown: true, title: 'Карточка слова', headerBackTitle: 'Назад' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!onboardingCompleted}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}
