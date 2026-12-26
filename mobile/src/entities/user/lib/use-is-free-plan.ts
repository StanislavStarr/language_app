import { useCurrentUser } from '../api/use-current-user';

export function useIsFreePlan(): boolean {
  const { data } = useCurrentUser();
  return data?.plan === 'free';
}
