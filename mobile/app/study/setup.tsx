import { useLocalSearchParams } from 'expo-router';

import { StudySetupPage } from '@/pages/study-setup';

export default function StudySetupRoute() {
  const { collectionId, itemId, kind } = useLocalSearchParams<{
    collectionId?: string;
    itemId?: string;
    kind?: string;
  }>();
  return (
    <StudySetupPage
      collectionId={collectionId}
      itemId={itemId}
      irregularVerbs={kind === 'irregular_verbs'}
    />
  );
}
