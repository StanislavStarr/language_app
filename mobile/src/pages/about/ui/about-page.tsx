import Constants from 'expo-constants';
import { Linking, View } from 'react-native';

import { AppText, BrandLockup, Button, Card, Screen } from '@/shared/ui';

const WIKTIONARY_URL = 'https://en.wiktionary.org';
const LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
const GUTENBERG_URL = 'https://www.gutenberg.org';

function open(url: string) {
  void Linking.openURL(url);
}

export function AboutPage() {
  const version = Constants.expoConfig?.version;

  return (
    <Screen belowHeader scrollable>
      <BrandLockup />
      {version ? <AppText variant="caption" tone="muted">{`Версия ${version}`}</AppText> : null}
      <AppText tone="muted">
        Читай книги на английском, сохраняй слова и повторяй их на занятиях.
      </AppText>
      <Card>
        <AppText variant="title">Использование AI</AppText>
        <AppText tone="muted">
          Для подсказок и ответов текст книг обрабатывается сервисом OpenAI.
        </AppText>
      </Card>
      <Card>
        <AppText variant="title">Словарные данные</AppText>
        <AppText variant="caption" tone="muted">
          Основаны на Wiktionary. Лицензия CC BY-SA 4.0. Данные могли быть изменены и дополнены.
        </AppText>
        <View style={{ gap: 8 }}>
          <Button
            label="Wiktionary"
            variant="secondary"
            onPress={() => {
              open(WIKTIONARY_URL);
            }}
          />
          <Button
            label="Лицензия CC BY-SA 4.0"
            variant="secondary"
            onPress={() => {
              open(LICENSE_URL);
            }}
          />
        </View>
      </Card>
      {__DEV__ ? (
        <Card>
          <AppText variant="title">Демонстрационные книги</AppText>
          <AppText variant="caption" tone="muted">
            В общественном достоянии. Источник — Project Gutenberg.
          </AppText>
          <Button
            label="Project Gutenberg"
            variant="secondary"
            onPress={() => {
              open(GUTENBERG_URL);
            }}
          />
        </Card>
      ) : null}
      <Card>
        <AppText variant="title">Приватность</AppText>
        <AppText variant="caption" tone="muted">
          Загруженные книги, слова, заметки и вопросы видны только вам и не передаются другим
          пользователям. Данные привязаны к аккаунту и сохраняются при смене телефона и
          переустановке приложения. Аккаунт и все данные можно удалить в настройках профиля.
        </AppText>
      </Card>
    </Screen>
  );
}
