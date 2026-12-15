import { getErrorMessage } from '@/shared/api';
import { showNotice } from '@/shared/lib';

import { useCreateBookmark } from '../api/use-create-bookmark';
import { BookmarkFormSheet } from './bookmark-form-sheet';

export type BookmarkTarget = {
  paragraphId: number;
  charStart: number;
  charEnd: number;
};

type Props = {
  bookId: string;
  target: BookmarkTarget;
  quote: string;
  onClose: () => void;
};

export function CreateBookmarkSheet({ bookId, target, quote, onClose }: Props) {
  const create = useCreateBookmark(bookId);

  return (
    <BookmarkFormSheet
      title="Новая закладка"
      quote={quote}
      initialComment=""
      pending={create.isPending}
      error={create.error ? getErrorMessage(create.error) : null}
      onSubmit={(comment) => {
        create.mutate(
          {
            paragraph_id: target.paragraphId,
            char_start: target.charStart,
            char_end: target.charEnd,
            comment,
          },
          {
            onSuccess: () => {
              onClose();
              showNotice({ message: 'Закладка добавлена' });
            },
          },
        );
      }}
      onClose={onClose}
    />
  );
}
