import { useLocalSearchParams } from 'expo-router';

export function useEmailParam(): string | null {
  const { email } = useLocalSearchParams<{ email?: string }>();
  return typeof email === 'string' && email !== '' ? email : null;
}
