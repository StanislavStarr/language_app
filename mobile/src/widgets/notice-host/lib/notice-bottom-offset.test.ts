import { TAB_BAR_HEIGHT } from '@/shared/ui';

import { NOTICE_GAP, noticeBottomOffset } from './notice-bottom-offset';

describe('noticeBottomOffset', () => {
  it('lifts the notice 12 above the tab bar on tab screens', () => {
    expect(noticeBottomOffset(['(tabs)', 'vocabulary'], 34)).toBe(34 + TAB_BAR_HEIGHT + NOTICE_GAP);
  });

  it('sits 12 above the safe area elsewhere', () => {
    expect(noticeBottomOffset(['books', '[bookId]', 'read'], 34)).toBe(34 + NOTICE_GAP);
  });
});
