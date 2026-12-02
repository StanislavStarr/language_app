import { useFreshBook, useToc } from '@/entities/book';
import { getErrorMessage } from '@/shared/api';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui';

import { ReaderScreen } from './reader-screen';

type Props = {
  bookId: string;
  peekPosition?: number;
};

export function ReaderPage({ bookId, peekPosition }: Props) {
  const book = useFreshBook(bookId);
  const toc = useToc(bookId);

  if (book.data === undefined || toc.data === undefined) {
    const error = book.error ?? toc.error;
    return error ? (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => {
          void book.refetch();
          void toc.refetch();
        }}
      />
    ) : (
      <LoadingState />
    );
  }
  if (toc.data.length === 0) {
    return (
      <EmptyState title="В книге нет глав" description="Попробуйте загрузить книгу ещё раз." />
    );
  }
  return <ReaderScreen book={book.data} toc={toc.data} peekPosition={peekPosition} />;
}
