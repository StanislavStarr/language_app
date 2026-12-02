import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { AnswerLanguage } from '@/entities/user';
import { apiClient, unwrap } from '@/shared/api';

import type { BookQuestion } from '../model/types';
import { askBookKeys } from './query-keys';

type Question = {
  question: string;
  answerLanguage: AnswerLanguage;
};

export function useAskBook(bookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ question, answerLanguage }: Question) =>
      unwrap(
        apiClient.POST('/api/v1/books/{book_id}/questions', {
          params: { path: { book_id: bookId } },
          body: { question, answer_language: answerLanguage },
        }),
      ),
    onSuccess: (answer) => {
      queryClient.setQueryData(
        askBookKeys.questions(bookId),
        (history: BookQuestion[] | undefined) => [answer, ...(history ?? [])],
      );
    },
  });
}
