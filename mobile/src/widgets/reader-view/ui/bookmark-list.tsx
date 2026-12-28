import { FlashList } from '@shopify/flash-list';
import { memo, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type Bookmark, useBookmarks } from '@/entities/bookmark';
import { getErrorMessage } from '@/shared/api';
import { useWithoutHidden } from '@/shared/lib';
import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  MIN_TOUCH_TARGET,
  SPACING,
  SwipeableRow,
} from '@/shared/ui';

type Props = {
  bookId: string;
  onJump: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmarkId: string) => void;
};

type RowProps = Omit<Props, 'bookId'> & { bookmark: Bookmark };

function bookmarkKey(bookmark: Bookmark): string {
  return bookmark.id;
}

const BookmarkRow = memo(function BookmarkRow({ bookmark, onJump, onEdit, onDelete }: RowProps) {
  const place = `Глава ${String(bookmark.chapter_index + 1)} · ${String(bookmark.progress_percent)}%`;

  return (
    <View style={styles.row}>
      <SwipeableRow
        rowId={bookmark.id}
        actionLabel="Удалить"
        actionAccessibilityLabel={`Удалить закладку: ${bookmark.text}`}
        onAction={() => {
          onDelete(bookmark.id);
        }}
      >
        <Card
          accessibilityLabel={`Перейти к закладке: ${bookmark.text}`}
          onPress={() => {
            onJump(bookmark);
          }}
        >
          <View style={styles.card}>
            <AppText variant="label">{place}</AppText>
            <AppText tone="muted">«{bookmark.text}»</AppText>
            {bookmark.comment === null ? null : <AppText>{bookmark.comment}</AppText>}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Изменить закладку: ${bookmark.text}`}
                hitSlop={SPACING.xs}
                onPress={() => {
                  onEdit(bookmark);
                }}
                style={styles.action}
              >
                <AppText variant="label" tone="primary">
                  Изменить
                </AppText>
              </Pressable>
            </View>
          </View>
        </Card>
      </SwipeableRow>
    </View>
  );
});

export function BookmarkList({ bookId, onJump, onEdit, onDelete }: Props) {
  const bookmarks = useBookmarks(bookId);
  const visible = useWithoutHidden(bookmarks.data ?? []);
  const renderRow = useCallback(
    ({ item }: { item: Bookmark }) => (
      <BookmarkRow bookmark={item} onJump={onJump} onEdit={onEdit} onDelete={onDelete} />
    ),
    [onJump, onEdit, onDelete],
  );

  if (bookmarks.error) {
    return (
      <ErrorState
        message={getErrorMessage(bookmarks.error)}
        onRetry={() => {
          void bookmarks.refetch();
        }}
      />
    );
  }
  if (bookmarks.data === undefined) {
    return <LoadingState />;
  }
  if (visible.length === 0) {
    return (
      <EmptyState
        title="Закладок пока нет"
        description="Выделите слово или фразу в тексте и нажмите «В закладки»."
      />
    );
  }
  return (
    <FlashList
      data={visible}
      keyExtractor={bookmarkKey}
      renderItem={renderRow}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  row: { paddingBottom: SPACING.sm },
  card: { gap: SPACING.xs },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACING.lg },
  action: { minHeight: MIN_TOUCH_TARGET / 2, justifyContent: 'center' },
});
