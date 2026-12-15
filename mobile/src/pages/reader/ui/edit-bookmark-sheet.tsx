import type { Bookmark } from '@/entities/bookmark';
import { getErrorMessage } from '@/shared/api';
import { showNotice } from '@/shared/lib';

import { useUpdateBookmark } from '../api/use-update-bookmark';
import { BookmarkFormSheet } from './bookmark-form-sheet';

type Props = {
  bookId: string;
  bookmark: Bookmark;
  onDelete: (bookmarkId: string) => void;
  onClose: () => void;
};

export function EditBookmarkSheet({ bookId, bookmark, onDelete, onClose }: Props) {
  const update = useUpdateBookmark(bookId);

  return (
    <BookmarkFormSheet
      title="Закладка"
      quote={bookmark.text}
      initialComment={bookmark.comment ?? ''}
      pending={update.isPending}
      error={update.error ? getErrorMessage(update.error) : null}
      onSubmit={(comment) => {
        update.mutate(
          { bookmarkId: bookmark.id, comment },
          {
            onSuccess: () => {
              onClose();
              showNotice({ message: 'Закладка обновлена' });
            },
          },
        );
      }}
      onDelete={() => {
        onClose();
        onDelete(bookmark.id);
      }}
      onClose={onClose}
    />
  );
}
