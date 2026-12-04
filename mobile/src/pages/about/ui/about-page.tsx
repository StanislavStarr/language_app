import { Linking } from 'react-native';

import { AppText, Button, Screen } from '@/shared/ui';

const WIKTIONARY_URL = 'https://en.wiktionary.org';
const LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
const GUTENBERG_URL = 'https://www.gutenberg.org';

export function AboutPage() {
  return (
    <Screen scrollable>
      <AppText variant="title">О приложении</AppText>
      <AppText>
        English Reader — приложение для изучения английских слов по настоящим книгам: читайте свои
        книги, нажимайте на слово, сохраняйте значение и повторяйте его на занятиях.
      </AppText>
      <AppText variant="caption" tone="muted">
        Словарь
      </AppText>
      <AppText>
        Словарные данные (значения, формы слов, произношение) основаны на Wiktionary и
        распространяются по лицензии CC BY-SA 4.0. Данные могли быть изменены и дополнены.
      </AppText>
      <Button
        label="Wiktionary"
        variant="secondary"
        onPress={() => {
          void Linking.openURL(WIKTIONARY_URL);
        }}
      />
      <Button
        label="Лицензия CC BY-SA 4.0"
        variant="secondary"
        onPress={() => {
          void Linking.openURL(LICENSE_URL);
        }}
      />
      <AppText variant="caption" tone="muted">
        Демонстрационные книги
      </AppText>
      <AppText>
        Демонстрационные книги находятся в общественном достоянии и взяты из Project Gutenberg.
      </AppText>
      <Button
        label="Project Gutenberg"
        variant="secondary"
        onPress={() => {
          void Linking.openURL(GUTENBERG_URL);
        }}
      />
      <AppText variant="caption" tone="muted">
        Приватность
      </AppText>
      <AppText>
        Загруженные книги, слова, заметки и вопросы видны только вам и не передаются другим
        пользователям. Аккаунт привязан к установке приложения: если удалить приложение, данные
        будут потеряны. Все данные можно удалить на экране «Профиль».
      </AppText>
    </Screen>
  );
}
