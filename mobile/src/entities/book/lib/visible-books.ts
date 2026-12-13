export function visibleBooks<Book extends { is_demo: boolean }>(
  books: readonly Book[],
  showDemo: boolean,
): Book[] {
  return showDemo ? [...books] : books.filter((book) => !book.is_demo);
}
