export const askBookKeys = {
  questions: (bookId: string) => ['books', 'questions', bookId] as const,
};
