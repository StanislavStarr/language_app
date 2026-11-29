import { useLocalSearchParams } from 'expo-router';

import { ReaderPage } from '@/pages/reader';

export default function ReadRoute() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();

  return <ReaderPage bookId={bookId} />;
}
