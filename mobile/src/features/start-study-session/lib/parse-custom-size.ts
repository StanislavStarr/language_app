import { MAX_SESSION_SIZE, MIN_SESSION_SIZE } from '../config/limits';

export function parseCustomSize(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const size = Number(trimmed);
  return size >= MIN_SESSION_SIZE && size <= MAX_SESSION_SIZE ? size : null;
}
