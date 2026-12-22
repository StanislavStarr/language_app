import { looksLikeEmail, normalizeEmail } from './email-address';

describe('email address', () => {
  it('normalizes case and surrounding spaces', () => {
    expect(normalizeEmail('  Reader@Example.COM ')).toBe('reader@example.com');
  });

  it.each(['reader@example.com', ' a@b.co '])('accepts %s', (email) => {
    expect(looksLikeEmail(email)).toBe(true);
  });

  it.each([
    '',
    'reader',
    'reader@',
    '@example.com',
    'a b@example.com',
    'a@b',
    `${'x'.repeat(250)}@e.com`,
  ])('rejects %s', (email) => {
    expect(looksLikeEmail(email)).toBe(false);
  });
});
