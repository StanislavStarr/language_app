import { useLocalSearchParams } from 'expo-router';

import { parsePeekPosition, ReaderPage } from '@/pages/reader';

export default function ReadRoute() {
  const { bookId, position } = useLocalSearchParams<{ bookId: string; position?: string }>();

  return <ReaderPage bookId={bookId} peekPosition={parsePeekPosition(position)} />;
}
