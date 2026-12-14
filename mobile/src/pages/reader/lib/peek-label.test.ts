import { ApiError } from '@/shared/api';

import { NO_TRANSLATION, PEEK_LOADING, peekLabel } from './peek-label';

describe('peekLabel', () => {
  it('shows the translation', () => {
    expect(peekLabel({ data: { translation: 'там' }, error: null })).toBe('там');
  });

  it('says there is no translation', () => {
    expect(peekLabel({ data: { translation: null }, error: null })).toBe(NO_TRANSLATION);
  });

  it('shows that the translation is loading', () => {
    expect(peekLabel({ data: undefined, error: null })).toBe(PEEK_LOADING);
  });

  it('explains an error', () => {
    const error = new ApiError('network_error', 'x', null, null);
    expect(peekLabel({ data: undefined, error })).not.toBe(PEEK_LOADING);
  });
});
