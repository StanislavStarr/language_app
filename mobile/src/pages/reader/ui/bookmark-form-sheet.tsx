import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, FormError, SPACING, TextField } from '@/shared/ui';

import { BOOKMARK_COMMENT_MAX_LENGTH } from '../lib/bookmark-limits';

type Props = {
  title: string;
  quote: string;
  initialComment: string;
  pending: boolean;
  error: string | null;
  onSubmit: (comment: string | null) => void;
  onDelete?: () => void;
  onClose: () => void;
};

export function BookmarkFormSheet({
  title,
  quote,
  initialComment,
  pending,
  error,
  onSubmit,
  onDelete,
  onClose,
}: Props) {
  const [comment, setComment] = useState(initialComment);

  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.content}>
        <AppText variant="title">{title}</AppText>
        <AppText tone="muted">«{quote}»</AppText>
        <TextField
          label="Комментарий (необязательно)"
          value={comment}
          onChangeText={setComment}
          multiline
          maxLength={BOOKMARK_COMMENT_MAX_LENGTH}
        />
        {error === null ? null : <FormError message={error} />}
        <Button
          label="Сохранить"
          loading={pending}
          onPress={() => {
            onSubmit(comment.trim() === '' ? null : comment.trim());
          }}
        />
        <Button label="Отмена" variant="link" onPress={onClose} />
        {onDelete === undefined ? null : (
          <Button label="Удалить закладку" variant="destructiveLink" onPress={onDelete} />
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.sm, paddingBottom: SPACING.sm },
});
