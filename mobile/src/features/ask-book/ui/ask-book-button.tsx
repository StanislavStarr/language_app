import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

type Props = {
  bookId: string;
};

export function AskBookButton({ bookId }: Props) {
  const router = useRouter();

  return (
    <Button
      label="Спросить"
      variant="secondary"
      onPress={() => {
        router.push(`/books/${bookId}/questions`);
      }}
    />
  );
}
