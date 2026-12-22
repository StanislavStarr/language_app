import { getRandomBytes } from 'expo-crypto';

import {
  DIGITS,
  GENERATED_PASSWORD_LENGTH,
  GENERATED_SPECIAL_CHARACTERS,
  LOWERCASE_LETTERS,
  UPPERCASE_LETTERS,
} from '../config/password';

const MAX_BYTE_RANGE = 256;
const ALL_CHARACTERS = `${UPPERCASE_LETTERS}${LOWERCASE_LETTERS}${DIGITS}${GENERATED_SPECIAL_CHARACTERS}`;

function randomIndex(bound: number): number {
  const limit = MAX_BYTE_RANGE - (MAX_BYTE_RANGE % bound);
  for (;;) {
    const [byte] = getRandomBytes(1);
    if (byte !== undefined && byte < limit) {
      return byte % bound;
    }
  }
}

function pick(alphabet: string): string {
  return alphabet.charAt(randomIndex(alphabet.length));
}

function shuffle(characters: string[]): string[] {
  const result = [...characters];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = randomIndex(index + 1);
    const current = result[index];
    const swapped = result[other];
    if (current !== undefined && swapped !== undefined) {
      result[index] = swapped;
      result[other] = current;
    }
  }
  return result;
}

export function generatePassword(): string {
  const required = [
    pick(UPPERCASE_LETTERS),
    pick(LOWERCASE_LETTERS),
    pick(DIGITS),
    pick(GENERATED_SPECIAL_CHARACTERS),
  ];
  const rest = Array.from({ length: GENERATED_PASSWORD_LENGTH - required.length }, () =>
    pick(ALL_CHARACTERS),
  );
  return shuffle([...required, ...rest]).join('');
}
