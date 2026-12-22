import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';
import { z } from 'zod';

import { SESSION_STORAGE_KEY } from '../config/session';

const storedSessionSchema = z.object({
  refreshToken: z.string().min(1),
  email: z.string().min(1),
});

export type StoredSession = z.infer<typeof storedSessionSchema>;

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export async function loadStoredSession(): Promise<StoredSession | null> {
  const raw = await getItemAsync(SESSION_STORAGE_KEY);
  if (raw === null) {
    return null;
  }
  const parsed = storedSessionSchema.safeParse(parseJson(raw));
  return parsed.success ? parsed.data : null;
}

export async function saveStoredSession(session: StoredSession): Promise<void> {
  await setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export async function clearStoredSession(): Promise<void> {
  await deleteItemAsync(SESSION_STORAGE_KEY);
}
