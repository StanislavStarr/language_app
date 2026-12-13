import { useLocalSearchParams } from 'expo-router';

import { VerbCardPage } from '@/pages/irregular-verbs';

export default function VerbCardRoute() {
  const { verbId } = useLocalSearchParams<{ verbId: string }>();
  return <VerbCardPage verbId={verbId} />;
}
