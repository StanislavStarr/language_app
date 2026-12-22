import { type PasswordRequirement, unmetPasswordRequirements } from '@/entities/session';

export type NewPasswordCheck = {
  valid: boolean;
  unmet: PasswordRequirement[];
  mismatch: boolean;
};

export function checkNewPassword(
  email: string,
  password: string,
  confirmation: string,
): NewPasswordCheck {
  const unmet = unmetPasswordRequirements(password, email);
  const mismatch = password !== confirmation;
  return { valid: unmet.length === 0 && !mismatch, unmet, mismatch };
}
