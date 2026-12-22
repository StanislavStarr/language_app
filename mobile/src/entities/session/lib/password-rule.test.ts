import { passwordHints } from './password-hints';
import { unmetPasswordRequirements } from './password-rule';

const EMAIL = 'reader@example.com';

describe('unmetPasswordRequirements', () => {
  it('accepts a password that meets every rule', () => {
    expect(unmetPasswordRequirements('Valid-Pass-1', EMAIL)).toEqual([]);
  });

  it('requires a digit', () => {
    expect(unmetPasswordRequirements('Valid-Password', EMAIL)).toEqual(['digit']);
  });

  it.each([
    ['Ab-1234', ['min_length']],
    ['Ab-12345', []],
    [`Ab-1${'x'.repeat(124)}`, []],
    [`Ab-1${'x'.repeat(125)}`, ['max_length']],
    ['valid-pass-1', ['uppercase']],
    ['VALID-PASS-1', ['lowercase']],
    ['ValidPass12', ['special']],
    ['Valid Pass-1', ['allowed_characters']],
    ['Валид-Pass-1', ['allowed_characters']],
    ['ValidPass', ['digit', 'special']],
    ['password', ['uppercase', 'digit', 'special']],
  ])('lists what %s lacks', (password, unmet) => {
    expect(unmetPasswordRequirements(password, EMAIL)).toEqual(unmet);
  });

  it('rejects a password equal to the address in any case', () => {
    expect(unmetPasswordRequirements('Reader1@Example.com', 'reader1@example.com')).toEqual([
      'different_from_email',
    ]);
  });
});

describe('passwordHints', () => {
  it('always shows the five main rules and marks the met ones', () => {
    const hints = passwordHints('abcdefgh', EMAIL);

    expect(hints.map((hint) => [hint.requirement, hint.met])).toEqual([
      ['min_length', true],
      ['uppercase', false],
      ['lowercase', true],
      ['digit', false],
      ['special', false],
    ]);
  });

  it('adds the other rules only when they are broken', () => {
    const hints = passwordHints('Valid Pass-1', EMAIL);

    expect(hints.map((hint) => hint.requirement)).toContain('allowed_characters');
    expect(passwordHints('Valid-Pass-1', EMAIL)).toHaveLength(5);
  });
});
