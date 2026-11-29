import { ApiError } from '@/shared/api';

import { savedItemId } from './saved-item-id';

describe('savedItemId', () => {
  it('returns the id of the existing vocabulary item from a conflict', () => {
    const error = new ApiError('already_in_vocabulary', 'x', 409, { vocabulary_item_id: 'item-9' });

    expect(savedItemId(error)).toBe('item-9');
  });

  it('ignores other error codes', () => {
    const error = new ApiError('rate_limited', 'x', 429, { vocabulary_item_id: 'item-9' });

    expect(savedItemId(error)).toBeNull();
  });

  it('ignores a conflict without an id', () => {
    expect(savedItemId(new ApiError('already_in_vocabulary', 'x', 409, null))).toBeNull();
  });

  it('ignores values that are not API errors', () => {
    expect(savedItemId(new Error('boom'))).toBeNull();
  });
});
