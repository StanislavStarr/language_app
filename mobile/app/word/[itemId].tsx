import { useLocalSearchParams } from 'expo-router';

import { WordCardPage } from '@/pages/word-card';

export default function WordCardRoute() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  return <WordCardPage itemId={itemId} />;
}
