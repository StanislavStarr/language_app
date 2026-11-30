import { useLocalSearchParams } from 'expo-router';

import { StudySetupPage } from '@/pages/study-setup';

export default function StudySetupRoute() {
  const { collectionId } = useLocalSearchParams<{ collectionId?: string }>();
  return <StudySetupPage collectionId={collectionId} />;
}
