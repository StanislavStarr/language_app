import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AudioButton, MeaningOption } from '@/entities/lexeme';
import { usePhrasalVerbs } from '@/entities/phrasal-verb';
import { getErrorMessage } from '@/shared/api';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SPACING,
} from '@/shared/ui';

type Props = {
  verbId: string;
};

export function PhrasalVerbCardPage({ verbId }: Props) {
  const router = useRouter();
  const { data: verbs, isPending, error, refetch } = usePhrasalVerbs();

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (verbs === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  const verb = verbs.find((candidate) => String(candidate.id) === verbId);
  if (verb === undefined) {
    return <EmptyState title="Выражение не найдено" description="Вернитесь к списку." />;
  }
  return (
    <Screen
      scrollable
      belowHeader
      footer={
        <Button
          label="Добавить в словарь"
          onPress={() => {
            router.push({ pathname: '/add-word', params: { text: verb.expression } });
          }}
        />
      }
    >
      <Card>
        <View style={styles.title}>
          <View style={styles.text}>
            <AppText variant="heading">{verb.expression}</AppText>
            {verb.ipa ? (
              <AppText variant="caption" tone="muted">
                {verb.ipa}
              </AppText>
            ) : null}
          </View>
          <AudioButton
            url={verb.audio_url}
            text={verb.expression}
            label={`Произношение: ${verb.expression}`}
            title="Слушать"
          />
        </View>
      </Card>
      {verb.meanings.map((meaning) => (
        <MeaningOption key={meaning.id} meaning={meaning} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { alignItems: 'center', flexDirection: 'row', gap: SPACING.md },
  text: { flex: 1 },
});
