import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCollections } from '@/entities/collection';
import { studyStageStep, useActiveStudySession } from '@/entities/study-session';
import { wordsCount } from '@/shared/lib';
import { AppText, Button, Card, ConfirmDialog, ProgressBar, SPACING } from '@/shared/ui';

import { useAbandonStudySession } from '../api/use-abandon-study-session';
import { StudyStartButton } from './study-start-button';

const ALL_WORDS_TITLE = 'Все слова';
const PRACTICE_MINUTES = 5;

type Props = {
  wordCount: number;
};

export function StudyHeroCard({ wordCount }: Props) {
  const router = useRouter();
  const { data: active } = useActiveStudySession();
  const { data: collections } = useCollections();
  const abandon = useAbandonStudySession();
  const [confirming, setConfirming] = useState(false);

  if (active === undefined || active === null) {
    if (wordCount === 0) {
      return null;
    }
    return (
      <Card tone="accent">
        <View style={styles.content}>
          <AppText variant="heading">Из книги — в память</AppText>
          <View>
            <AppText tone="muted">{`${wordsCount(wordCount)} из твоего чтения`}</AppText>
            <AppText tone="muted">{`Короткая практика на ${String(PRACTICE_MINUTES)} минут`}</AppText>
          </View>
          <StudyStartButton />
        </View>
      </Card>
    );
  }
  const { label, step, total } = studyStageStep(active);
  const title =
    active.collection_id === null
      ? ALL_WORDS_TITLE
      : (collections?.find((collection) => collection.id === active.collection_id)?.name ??
        ALL_WORDS_TITLE);
  const size = active.kind === 'irregular_verbs' ? active.verbs.length : active.items.length;

  return (
    <View style={styles.contentWrapper}>
      <Card tone="accent">
        <View style={styles.content}>
          <AppText variant="heading">Продолжим с того же места?</AppText>
          <View>
            <AppText tone="muted">{`${title} · ${wordsCount(size)}`}</AppText>
            <AppText tone="muted">{`${label} · этап ${String(step)} из ${String(total)}`}</AppText>
          </View>
          <ProgressBar
            value={step / total}
            accessibilityLabel={`Этап ${String(step)} из ${String(total)}`}
          />
          <Button
            label="Продолжить занятие"
            onPress={() => {
              router.push(`/study/${active.id}`);
            }}
          />
          <Button
            label="Прекратить занятие"
            variant="destructiveLink"
            loading={abandon.isPending}
            onPress={() => {
              setConfirming(true);
            }}
          />
          {confirming ? (
            <ConfirmDialog
              title="Прекратить урок?"
              message="Прогресс этого урока будет потерян."
              confirmLabel="Прекратить"
              loading={abandon.isPending}
              onConfirm={() => {
                abandon.mutate(active.id, {
                  onSettled: () => {
                    setConfirming(false);
                  },
                });
              }}
              onCancel={() => {
                setConfirming(false);
              }}
            />
          ) : null}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  contentWrapper: { marginBottom: SPACING.md },
  content: { gap: SPACING.s12 },
});
