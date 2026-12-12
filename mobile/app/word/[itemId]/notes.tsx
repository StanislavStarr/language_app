import { useLocalSearchParams } from 'expo-router';

import { WordNotesPage } from '@/pages/word-card';

export default function WordNotesRoute() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  return <WordNotesPage itemId={itemId} />;
}
