import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { noticeDuration, useNoticeStore } from '@/shared/lib';
import { BottomNotice } from '@/shared/ui';

export function NoticeHost() {
  const notice = useNoticeStore((state) => state.notice);
  const hide = useNoticeStore((state) => state.hide);
  const insets = useSafeAreaInsets();
  const noticeId = notice?.id;
  const duration = notice === null ? null : noticeDuration(notice);

  useEffect(() => {
    if (noticeId === undefined || duration === null) {
      return undefined;
    }
    const timer = setTimeout(hide, duration);
    return () => {
      clearTimeout(timer);
    };
  }, [noticeId, duration, hide]);

  if (notice === null) {
    return null;
  }
  const { onAction } = notice;
  return (
    <View pointerEvents="box-none" style={[styles.host, { paddingBottom: insets.bottom }]}>
      <BottomNotice
        message={notice.message}
        actionLabel={notice.actionLabel}
        onAction={
          onAction === undefined
            ? undefined
            : () => {
                hide();
                onAction();
              }
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: StyleSheet.absoluteFill,
});
