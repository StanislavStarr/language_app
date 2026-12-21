import { useLocalSearchParams } from 'expo-router';

import { PhrasalVerbCardPage } from '@/pages/phrasal-verbs';

export default function PhrasalVerbCardRoute() {
  const { verbId } = useLocalSearchParams<{ verbId: string }>();
  return <PhrasalVerbCardPage verbId={verbId} />;
}
