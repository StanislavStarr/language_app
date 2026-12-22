import {
  ASCII_PUNCTUATION,
  DIGITS,
  LOWERCASE_LETTERS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  UPPERCASE_LETTERS,
} from '../config/password';

export type PasswordRequirement =
  | 'min_length'
  | 'max_length'
  | 'allowed_characters'
  | 'uppercase'
  | 'lowercase'
  | 'digit'
  | 'special'
  | 'different_from_email';

const ALLOWED_CHARACTERS = new Set(
  `${UPPERCASE_LETTERS}${LOWERCASE_LETTERS}${DIGITS}${ASCII_PUNCTUATION}`,
);

function hasAny(password: string, characters: string): boolean {
  return [...password].some((character) => characters.includes(character));
}

function isMet(requirement: PasswordRequirement, password: string, email: string): boolean {
  switch (requirement) {
    case 'min_length':
      return password.length >= PASSWORD_MIN_LENGTH;
    case 'max_length':
      return password.length <= PASSWORD_MAX_LENGTH;
    case 'allowed_characters':
      return [...password].every((character) => ALLOWED_CHARACTERS.has(character));
    case 'uppercase':
      return hasAny(password, UPPERCASE_LETTERS);
    case 'lowercase':
      return hasAny(password, LOWERCASE_LETTERS);
    case 'digit':
      return hasAny(password, DIGITS);
    case 'special':
      return hasAny(password, ASCII_PUNCTUATION);
    case 'different_from_email':
      return password.toLowerCase() !== email.toLowerCase();
  }
}

export const PASSWORD_REQUIREMENTS: readonly PasswordRequirement[] = [
  'min_length',
  'uppercase',
  'lowercase',
  'digit',
  'special',
  'allowed_characters',
  'max_length',
  'different_from_email',
];

export function unmetPasswordRequirements(password: string, email: string): PasswordRequirement[] {
  return PASSWORD_REQUIREMENTS.filter((requirement) => !isMet(requirement, password, email));
}
