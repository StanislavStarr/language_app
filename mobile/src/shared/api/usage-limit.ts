import { showNotice } from '../lib/notice-store';
import { ApiError } from './api-error';

export const USAGE_LIMIT_CODE = 'usage_limit_exceeded';
export const PLAN_REQUIRED_CODE = 'plan_required';
export const USAGE_LIMIT_NOTICE = 'Лимит на сегодня исчерпан';

export function isUsageLimitError(error: unknown): boolean {
  return error instanceof ApiError && error.code === USAGE_LIMIT_CODE;
}

export function isPlanRequiredError(error: unknown): boolean {
  return error instanceof ApiError && error.code === PLAN_REQUIRED_CODE;
}

export function showUsageLimitNotice(): void {
  showNotice({ message: USAGE_LIMIT_NOTICE });
}

export function notifyUsageLimit(error: unknown): boolean {
  if (!isUsageLimitError(error)) {
    return false;
  }
  showUsageLimitNotice();
  return true;
}
