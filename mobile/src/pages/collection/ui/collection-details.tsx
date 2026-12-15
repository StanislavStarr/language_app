import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCollection } from '@/entities/collection';
import { AddWordsSheet } from '@/features/manage-collection';
import { StudyStartButton } from '@/features/start-study-session';
import { getErrorMessage } from '@/shared/api';
import { wordsCount } from '@/shared/lib';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SPACING,
} from '@/shared/ui';
import { WordList } from '@/widgets/word-list';

import { CollectionMenu } from './collection-menu';

type Props = {
  collectionId: string;
};

const EMPTY_THEME = (
  <EmptyState
    title="В этой теме пока нет слов"
    description="Добавь слова из своего словаря или найди новые."
  />
);

export function CollectionDetails({ collectionId }: Props) {
  const { data: collection, isPending, error, refetch } = useCollection(collectionId);
  const [adding, setAdding] = useState(false);

  if (isPending && !error) {
    return <LoadingState />;
  }
  if (collection === undefined) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }
  return (
    <Screen
      belowHeader
      footer={
        <View style={styles.footer}>
          {collection.item_count > 0 ? (
            <StudyStartButton collectionId={collection.id} label="Учить слова" />
          ) : null}
          <Button
            label="Добавить слова"
            variant={collection.item_count > 0 ? 'secondary' : 'primary'}
            onPress={() => {
              setAdding(true);
            }}
          />
        </View>
      }
    >
      <Stack.Screen
        options={{
          title: collection.name,
          headerRight: () => <CollectionMenu collection={collection} />,
        }}
      />
      <WordList
        collectionId={collection.id}
        header={
          <AppText variant="caption" tone="muted">
            {wordsCount(collection.item_count)}
          </AppText>
        }
        empty={EMPTY_THEME}
      />
      {adding ? (
        <AddWordsSheet
          collectionId={collection.id}
          onClose={() => {
            setAdding(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: SPACING.sm },
});
