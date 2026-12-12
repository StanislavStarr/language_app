import { Chip } from '@/shared/ui';

import { useCurrentUser } from '../api/use-current-user';

export function LevelChip() {
  const { data: user } = useCurrentUser();

  if (user === undefined) {
    return null;
  }
  return <Chip label={`EN · ${user.cefr_level}`} />;
}
