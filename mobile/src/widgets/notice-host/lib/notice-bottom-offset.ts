import { TAB_BAR_HEIGHT } from '@/shared/ui';

export const NOTICE_GAP = 12;

const TABS_SEGMENT = '(tabs)';

export function noticeBottomOffset(segments: readonly string[], bottomInset: number): number {
  const tabBarVisible = segments[0] === TABS_SEGMENT;
  return bottomInset + NOTICE_GAP + (tabBarVisible ? TAB_BAR_HEIGHT : 0);
}
