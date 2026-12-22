import { getRandomBytes } from 'expo-crypto';

import { generatePassword } from './generate-password';
import { unmetPasswordRequirements } from './password-rule';

let state = 123456789;

function nextByte(): number {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state >>> 24;
}

describe('generatePassword', () => {
  beforeEach(() => {
    jest
      .mocked(getRandomBytes)
      .mockImplementation((length) => Uint8Array.from({ length }, nextByte));
  });

  it('always has 16 characters and meets the rule over many runs', () => {
    for (let run = 0; run < 500; run += 1) {
      const password = generatePassword();

      expect(password).toHaveLength(16);
      expect(unmetPasswordRequirements(password, 'reader@example.com')).toEqual([]);
    }
  });

  it('does not repeat itself', () => {
    const passwords = new Set(Array.from({ length: 200 }, generatePassword));

    expect(passwords.size).toBe(200);
  });

  it('contains an upper, a lower, a digit and a special character every time', () => {
    for (let run = 0; run < 200; run += 1) {
      const password = generatePassword();

      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[0-9]/);
      expect(password).toMatch(/[^A-Za-z0-9]/);
    }
  });

  it('skips random bytes that would bias the choice', () => {
    jest
      .mocked(getRandomBytes)
      .mockImplementationOnce((length) => Uint8Array.from({ length }, () => 255))
      .mockImplementation((length) => Uint8Array.from({ length }, nextByte));

    expect(generatePassword()).toHaveLength(16);
    expect(jest.mocked(getRandomBytes).mock.calls.length).toBeGreaterThan(16);
  });
});
