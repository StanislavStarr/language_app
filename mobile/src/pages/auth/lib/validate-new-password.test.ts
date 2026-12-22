import { checkNewPassword } from './validate-new-password';

const EMAIL = 'reader@example.com';

describe('checkNewPassword', () => {
  it('accepts a strong password that is repeated exactly', () => {
    expect(checkNewPassword(EMAIL, 'Valid-Pass-1', 'Valid-Pass-1')).toEqual({
      valid: true,
      unmet: [],
      mismatch: false,
    });
  });

  it('reports a different repeat even when the rule is met', () => {
    expect(checkNewPassword(EMAIL, 'Valid-Pass-1', 'Valid-Pass-2')).toEqual({
      valid: false,
      unmet: [],
      mismatch: true,
    });
  });

  it('reports the unmet rules of a weak password', () => {
    const check = checkNewPassword(EMAIL, 'weak', 'weak');

    expect(check.valid).toBe(false);
    expect(check.unmet).toEqual(['min_length', 'uppercase', 'digit', 'special']);
  });
});
