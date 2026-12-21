import type { PhrasalVerb } from '@/entities/phrasal-verb';
import { AppText, Card } from '@/shared/ui';

import { shortMeaning } from '../lib/matches-phrasal-verb';

type Props = {
  verb: PhrasalVerb;
  onPress: (verb: PhrasalVerb) => void;
};

export function PhrasalVerbRow({ verb, onPress }: Props) {
  const meaning = shortMeaning(verb);
  return (
    <Card
      accessibilityLabel={meaning ? `${verb.expression}, ${meaning}` : verb.expression}
      onPress={() => {
        onPress(verb);
      }}
    >
      <AppText variant="button">{verb.expression}</AppText>
      {meaning ? (
        <AppText variant="caption" tone="muted">
          {meaning}
        </AppText>
      ) : null}
    </Card>
  );
}
