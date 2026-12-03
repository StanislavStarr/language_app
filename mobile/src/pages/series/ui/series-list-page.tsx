import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useSeriesList } from '@/entities/book-line';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SPACING,
} from '@/shared/ui';

export function SeriesListPage() {
  const router = useRouter();
  const { data: series, error, refetch } = useSeriesList();

  if (series === undefined) {
    return error ? (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  return (
    <Screen>
      <Button
        label="Новая серия"
        onPress={() => {
          router.push('/series/new');
        }}
      />
      {series.length === 0 ? (
        <EmptyState
          title="Серий пока нет"
          description="Объедините книги в серию, и вопрос к новому тому сможет опираться на предыдущие."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {series.map((item) => (
            <View key={item.id}>
              <Button
                label={item.title}
                accessibilityLabel={`${item.title}, томов: ${item.books.length}`}
                variant="secondary"
                onPress={() => {
                  router.push(`/series/${item.id}`);
                }}
              />
              <AppText variant="caption" tone="muted">
                {`Томов: ${item.books.length}`}
              </AppText>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.md, paddingTop: SPACING.md },
});
