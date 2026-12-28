const BASE_TIMEOUT_MS = 3_000;
const TIMEOUT_PER_CHARACTER_MS = 150;

export function speechTimeoutMs(text: string): number {
  return BASE_TIMEOUT_MS + text.length * TIMEOUT_PER_CHARACTER_MS;
}
