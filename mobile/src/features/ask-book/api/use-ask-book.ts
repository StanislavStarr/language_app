import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiClient, unwrap } from '@/shared/api';

import type { BookQuestion } from '../model/types';
import { askBookKeys } from './query-keys';

export type AskVariables = {
  question: string;
  signal?: AbortSignal;
};

export function useAskBook(bookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ question, signal }: AskVariables) =>
      unwrap(
        apiClient.POST('/api/v1/books/{book_id}/questions', {
          params: { path: { book_id: bookId } },
          body: { question },
          signal,
        }),
      ),
    onError: () => queryClient.invalidateQueries({ queryKey: askBookKeys.questions(bookId) }),
    onSuccess: (answer) => {
      queryClient.setQueryData(
        askBookKeys.questions(bookId),
        (history: BookQuestion[] | undefined) => [answer, ...(history ?? [])],
      );
    },
  });
}
