import { useSegments } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { noticeDuration, useNoticeStore, useReduceMotion } from '@/shared/lib';
import { BottomNotice, NOTICE_EXIT_MS, SPACING } from '@/shared/ui';

import { noticeBottomOffset } from '../lib/notice-bottom-offset';

export function NoticeHost() {
  const notice = useNoticeStore((state) => state.notice);
  const hide = useNoticeStore((state) => state.hide);
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const reduceMotion = useReduceMotion();
  const [leavingId, setLeavingId] = useState<number | null>(null);
  const [dismissedId, setDismissedId] = useState<number | null>(null);
  const noticeId = notice?.id;
  const dismissed = noticeId !== undefined && dismissedId === noticeId;
  const onNoticeDismiss = notice?.onDismiss;
  const dismiss = useCallback(() => {
    if (noticeId !== undefined) {
      setDismissedId(noticeId);
      onNoticeDismiss?.();
    }
  }, [noticeId, onNoticeDismiss]);
  const duration = notice === null ? null : noticeDuration(notice);
  const message = notice?.message;

  useEffect(() => {
    if (noticeId === undefined || duration === null) {
      return undefined;
    }
    const wait = dismissed ? 0 : duration;
    const leave = setTimeout(() => {
      setLeavingId(noticeId);
    }, wait);
    const remove = setTimeout(hide, wait + NOTICE_EXIT_MS);
    return () => {
      clearTimeout(leave);
      clearTimeout(remove);
    };
  }, [noticeId, duration, dismissed, hide]);

  useEffect(() => {
    if (message !== undefined && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [noticeId, message]);

  if (notice === null || duration === null) {
    return null;
  }
  const { onAction } = notice;
  const leaving = dismissed || leavingId === notice.id;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { paddingBottom: noticeBottomOffset(segments, insets.bottom) }]}
    >
      <BottomNotice
        key={notice.id}
        message={notice.message}
        durationMs={duration}
        leaving={leaving}
        reduceMotion={reduceMotion}
        actionLabel={notice.actionLabel}
        onDismiss={leaving ? undefined : dismiss}
        onAction={
          onAction === undefined || leaving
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
  host: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    paddingHorizontal: SPACING.s20,
  },
});
