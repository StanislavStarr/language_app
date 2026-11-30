import { useLocalSearchParams } from 'expo-router';

import { StudySetupPage } from '@/pages/study-setup';

export default function StudySetupRoute() {
  const { collectionId, kind } = useLocalSearchParams<{ collectionId?: string; kind?: string }>();
  return <StudySetupPage collectionId={collectionId} irregularVerbs={kind === 'irregular_verbs'} />;
}
