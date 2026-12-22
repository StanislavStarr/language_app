export const EMAIL_CODE_LENGTH = 6;
export const EMAIL_CODE_ERROR = `Введи ${EMAIL_CODE_LENGTH} цифр из письма`;

const EMAIL_CODE_PATTERN = new RegExp(`^[0-9]{${EMAIL_CODE_LENGTH}}$`);

export function normalizeEmailCode(code: string): string {
  return code.replace(/[^0-9]/g, '');
}

export function isEmailCode(code: string): boolean {
  return EMAIL_CODE_PATTERN.test(code);
}
