import { StyleSheet, View } from 'react-native';

import { getErrorMessage, NETWORK_ERROR_CODE, toApiError } from '@/shared/api';
import { AppText, Button, Card, Screen, SPACING } from '@/shared/ui';

type Props = {
  error: Error;
  onRetry: () => void;
};

export function SignInErrorPage({ error, onRetry }: Props) {
  const { code, message } = toApiError(error);
  const waking = code === NETWORK_ERROR_CODE;

  return (
    <Screen>
      <AppText variant="label" tone="primary">
        LANGUAGE READER
      </AppText>
      <AppText variant="heading">С возвращением!</AppText>
      <AppText tone="muted">Войди, чтобы продолжить чтение и практику слов.</AppText>
      <Card>
        <View style={styles.card}>
          <AppText variant="title">{waking ? 'Сервер просыпается' : 'Не удалось войти'}</AppText>
          <AppText tone="muted">
            {waking
              ? 'Первый запуск может занять немного времени. Подожди и повтори попытку.'
              : getErrorMessage(error)}
          </AppText>
          <Button label="Повторить" variant="secondary" onPress={onRetry} />
        </View>
      </Card>
      {__DEV__ ? (
        <AppText variant="caption" tone="muted">
          {`${code}: ${message}`}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: SPACING.sm } });
