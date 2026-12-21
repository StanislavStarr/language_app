import { normalizeText } from './normalize-text';

describe('normalizeText', () => {
  it('trims, collapses spaces, lower-cases and unifies apostrophes', () => {
    expect(normalizeText('  Don\u2019t   GO ')).toBe("don't go");
  });

  it('composes combining characters', () => {
    expect(normalizeText('cafe\u0301')).toBe('caf\u00e9');
  });
});
