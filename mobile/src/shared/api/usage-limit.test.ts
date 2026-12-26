import { useNoticeStore } from '../lib/notice-store';
import { ApiError } from './api-error';
import {
  isPlanRequiredError,
  isUsageLimitError,
  notifyUsageLimit,
  USAGE_LIMIT_NOTICE,
} from './usage-limit';

const LIMIT = new ApiError('usage_limit_exceeded', 'x', 429, null);
const CLOSED = new ApiError('plan_required', 'x', 403, null);

describe('usage limit errors', () => {
  beforeEach(() => {
    useNoticeStore.setState({ notice: null, queue: [] });
  });

  it('tells a limit from a closed function and from anything else', () => {
    expect([isUsageLimitError(LIMIT), isUsageLimitError(CLOSED), isUsageLimitError(null)]).toEqual([
      true,
      false,
      false,
    ]);
    expect([isPlanRequiredError(CLOSED), isPlanRequiredError(LIMIT)]).toEqual([true, false]);
  });

  it('shows the toast for a limit and reports that it handled the error', () => {
    expect(notifyUsageLimit(LIMIT)).toBe(true);

    expect(useNoticeStore.getState().notice?.message).toBe(USAGE_LIMIT_NOTICE);
  });

  it('leaves other errors to the caller', () => {
    expect(notifyUsageLimit(CLOSED)).toBe(false);

    expect(useNoticeStore.getState().notice).toBeNull();
  });
});
