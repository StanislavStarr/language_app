import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { getErrorMessage, isUsageLimitError, notifyUsageLimit } from '@/shared/api';
import { AppText, BottomSheet, Button, ErrorState, LoadingState, SPACING } from '@/shared/ui';

import { type PassageTarget, usePassageTranslation } from '../api/use-passage-translation';

type Props = {
  target: PassageTarget | null;
  onBookmark?: () => void;
  onClose: () => void;
};

export function PassageTranslationSheet({ target, onBookmark, onClose }: Props) {
  return target === null ? null : (
    <SheetContent
      key={`${target.bookId}:${target.paragraphId}:${String(target.charStart)}:${String(target.charEnd)}`}
      target={target}
      onBookmark={onBookmark}
      onClose={onClose}
    />
  );
}

type ContentProps = {
  target: PassageTarget;
  onBookmark?: () => void;
  onClose: () => void;
};

function SheetContent({ target, onBookmark, onClose }: ContentProps) {
  const translation = usePassageTranslation(target);
  const limitReached = isUsageLimitError(translation.error);

  useEffect(() => {
    if (limitReached) {
      notifyUsageLimit(translation.error);
      onClose();
    }
  }, [limitReached, translation.error, onClose]);

  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.content}>
        <AppText variant="title">Перевод</AppText>
        {translation.error && !limitReached ? (
          <ErrorState
            compact
            message={getErrorMessage(translation.error)}
            onRetry={() => {
              void translation.refetch();
            }}
          />
        ) : null}
        {translation.data === undefined && (!translation.error || limitReached) ? (
          <LoadingState label="Переводим…" compact />
        ) : null}
        {translation.data ? (
          <>
            <View style={styles.group}>
              <AppText variant="micro" tone="muted">
                ОРИГИНАЛ
              </AppText>
              <AppText variant="title">{translation.data.text}</AppText>
            </View>
            <View style={styles.group}>
              <AppText variant="micro" tone="muted">
                ПЕРЕВОД
              </AppText>
              <AppText variant="title">{translation.data.translation}</AppText>
            </View>
            <AppText variant="caption" tone="muted">
              В словарь можно добавить слово или выражение из одного-двух слов (или фразовый глагол
              из трёх). Выделите, чтобы найти значение и сохранить.
            </AppText>
          </>
        ) : null}
        {onBookmark === undefined ? null : (
          <Button label="В закладки" variant="secondary" onPress={onBookmark} />
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: SPACING.md },
  group: { gap: SPACING.xs },
});
