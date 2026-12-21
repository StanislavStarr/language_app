import { Stack } from 'expo-router';

import { isOnboardingCompleted, useCurrentUser } from '@/entities/user';
import { useTheme } from '@/shared/ui';

import { stackScreenOptions } from './navigation-options';
import { seriesEditorTitle } from './series-editor-title';

export function RootNavigator() {
  const theme = useTheme();
  const { data: user } = useCurrentUser();
  const onboardingCompleted = user !== undefined && isOnboardingCompleted(user);

  return (
    <Stack screenOptions={stackScreenOptions(theme)}>
      <Stack.Protected guard={onboardingCompleted}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="collection/[collectionId]"
          options={{ headerShown: true, title: 'Тема', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="collection/new"
          options={{ headerShown: true, title: 'Новая тема', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="add-word"
          options={{ headerShown: true, title: 'Добавить слово', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen name="books/[bookId]/read" options={{ headerShown: false }} />
        <Stack.Screen
          name="books/[bookId]/questions"
          options={{ headerShown: true, title: 'Вопросы к книге', headerBackTitle: 'Чтение' }}
        />
        <Stack.Screen
          name="series/index"
          options={{ headerShown: true, title: 'Серии книг', headerBackTitle: 'Библиотека' }}
        />
        <Stack.Screen
          name="series/[seriesId]"
          options={({ route }) => ({
            headerShown: true,
            title: seriesEditorTitle(route.params),
            headerBackTitle: 'Серии',
          })}
        />
        <Stack.Screen
          name="irregular-verbs/index"
          options={{ headerShown: true, title: 'Неправильные глаголы', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="irregular-verbs/[verbId]"
          options={{ headerShown: true, title: 'Три формы глагола', headerBackTitle: 'Глаголы' }}
        />
        <Stack.Screen
          name="phrasal-verbs/index"
          options={{ headerShown: true, title: 'Фразовые глаголы', headerBackTitle: 'Словарь' }}
        />
        <Stack.Screen
          name="phrasal-verbs/[verbId]"
          options={{ headerShown: true, title: 'Выражение', headerBackTitle: 'Фразовые' }}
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
          name="reader-settings"
          options={{ headerShown: true, title: 'Настройки чтения', headerBackTitle: 'Назад' }}
        />
        <Stack.Screen
          name="profile-settings"
          options={{ headerShown: true, title: 'Настройки профиля', headerBackTitle: 'Профиль' }}
        />
        <Stack.Screen
          name="about"
          options={{ headerShown: true, title: 'О приложении', headerBackTitle: 'Профиль' }}
        />
        <Stack.Screen
          name="word/[itemId]/index"
          options={{ headerShown: true, title: 'Карточка слова', headerBackTitle: 'Назад' }}
        />
        <Stack.Screen
          name="word/[itemId]/notes"
          options={{ headerShown: true, title: 'Заметка и темы', headerBackTitle: 'Карточка' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!onboardingCompleted}>
        <Stack.Screen
          name="onboarding"
          options={{ headerShown: true, title: 'Добро пожаловать', headerBackVisible: false }}
        />
      </Stack.Protected>
    </Stack>
  );
}
