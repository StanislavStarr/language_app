import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../config/password';
import {
  PASSWORD_REQUIREMENTS,
  type PasswordRequirement,
  unmetPasswordRequirements,
} from './password-rule';

export type PasswordHint = {
  requirement: PasswordRequirement;
  label: string;
  met: boolean;
};

const ALWAYS_SHOWN: readonly PasswordRequirement[] = [
  'min_length',
  'uppercase',
  'lowercase',
  'digit',
  'special',
];

const LABELS: Record<PasswordRequirement, string> = {
  min_length: `Не меньше ${PASSWORD_MIN_LENGTH} символов`,
  max_length: `Не больше ${PASSWORD_MAX_LENGTH} символов`,
  allowed_characters: 'Только латинские буквы, цифры и знаки без пробелов',
  uppercase: 'Заглавная латинская буква',
  lowercase: 'Строчная латинская буква',
  digit: 'Цифра',
  special: 'Спецсимвол, например ! или #',
  different_from_email: 'Пароль не совпадает с почтой',
};

export function passwordHints(password: string, email: string): PasswordHint[] {
  const unmet = unmetPasswordRequirements(password, email);
  return PASSWORD_REQUIREMENTS.filter(
    (requirement) => ALWAYS_SHOWN.includes(requirement) || unmet.includes(requirement),
  ).map((requirement) => ({
    requirement,
    label: LABELS[requirement],
    met: !unmet.includes(requirement),
  }));
}
