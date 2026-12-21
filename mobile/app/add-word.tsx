import { useLocalSearchParams } from 'expo-router';

import { AddWordPage } from '@/pages/add-word';

export default function AddWordRoute() {
  const { text } = useLocalSearchParams<{ text?: string }>();
  return <AddWordPage initialText={typeof text === 'string' ? text : undefined} />;
}
