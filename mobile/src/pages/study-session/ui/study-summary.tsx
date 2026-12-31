import { useRouter } from 'expo-router';
import { View } from 'react-native';

import type { StudySession } from '@/entities/study-session';
import { useStartStudySession } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { pluralizeRu } from '@/shared/lib';
import { AppText, Button, Card, Chip, FormError, Screen } from '@/shared/ui';

import { styles } from './study-summary-styles';

const REVIEW_WORDS_SHOWN = 5;
const NOUNS = {
  vocabulary: {
    counted: { one: 'слово', few: 'слова', many: 'слов' },
    inSession: { one: 'слово в занятии', few: 'слова в занятии', many: 'слов в занятии' },
  },
  irregular_verbs: {
    counted: { one: 'глагол', few: 'глагола', many: 'глаголов' },
    inSession: { one: 'глагол в занятии', few: 'глагола в занятии', many: 'глаголов в занятии' },
  },
};
const STAGE_DONE = { one: 'этап пройден', few: 'этапа пройдено', many: 'этапов пройдено' };
const MIN_REPEAT_WORDS = 2;

type Props = {
  session: StudySession;
  studiedCount: number;
  onDone: () => void;
  toLibrary: () => void;
};

export function StudySummary({ session, studiedCount, onDone, toLibrary }: Props) {
  const router = useRouter();
  const start = useStartStudySession();
  const nouns = NOUNS[session.kind];
  const words = session.kind === 'vocabulary' ? session.items : [];
  const stages = session.stages.length;

  const repeat = () => {
    start.mutate(
      {
        mode: 'manual',
        item_ids: words.map((word) => word.id),
        size: words.length,
      },
      { onSuccess: (created) => router.replace(`/study/${created.id}`) },
    );
  };

  return (
    <Screen
      belowHeader
      scrollable
      footer={
        <View style={styles.footer}>
          <Button label="Открыть словарь" onPress={onDone} />
          <Button label="Перейти в Библиотеку" variant="link" onPress={toLibrary} />
        </View>
      }
    >
      <Chip label="ГОТОВО" selected soft />
      <AppText variant="heading">
        {`Ещё ${String(studiedCount)} ${pluralizeRu(studiedCount, nouns.counted)} стали ближе`}
      </AppText>
      <AppText tone="muted">Ты прошёл все этапы занятия.</AppText>
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Card tone="accent">
            <AppText variant="heading" tone="primary">
              {String(studiedCount)}
            </AppText>
            <AppText variant="caption" tone="muted">
              {pluralizeRu(studiedCount, nouns.inSession)}
            </AppText>
          </Card>
        </View>
        <View style={styles.stat}>
          <Card tone="accent">
            <AppText variant="heading" tone="primary">
              {String(stages)}
            </AppText>
            <AppText variant="caption" tone="muted">
              {pluralizeRu(stages, STAGE_DONE)}
            </AppText>
          </Card>
        </View>
      </View>
      {words.length > 0 ? (
        <Card>
          <AppText variant="title">Можно ещё раз закрепить</AppText>
          <AppText tone="muted">
            {words
              .slice(0, REVIEW_WORDS_SHOWN)
              .map((word) => word.text)
              .join(' · ')}
          </AppText>
        </Card>
      ) : null}
      {words.length >= MIN_REPEAT_WORDS ? (
        <Button
          label="Повторить эти слова"
          variant="secondary"
          loading={start.isPending}
          onPress={repeat}
        />
      ) : null}
      {start.error ? <FormError message={getErrorMessage(start.error)} /> : null}
    </Screen>
  );
}
