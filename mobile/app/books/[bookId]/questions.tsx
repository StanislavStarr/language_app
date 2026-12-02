import { useLocalSearchParams } from 'expo-router';

import { BookQaPage } from '@/pages/book-qa';

export default function BookQuestionsRoute() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();

  return <BookQaPage bookId={bookId} />;
}
