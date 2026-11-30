import { useLocalSearchParams } from 'expo-router';

import { StudySessionPage } from '@/pages/study-session';

export default function StudySessionRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  return <StudySessionPage sessionId={sessionId} />;
}
