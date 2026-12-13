import type { StudyVerb } from '@/entities/study-session';
import { AppText, Card } from '@/shared/ui';

import { verbForms } from '../lib/matches-verb';

type Props = {
  verb: StudyVerb;
  onPress: (verb: StudyVerb) => void;
};

export function VerbRow({ verb, onPress }: Props) {
  return (
    <Card
      accessibilityLabel={`${verbForms(verb)}, ${verb.translation}`}
      onPress={() => {
        onPress(verb);
      }}
    >
      <AppText variant="button">{verbForms(verb)}</AppText>
      <AppText variant="caption" tone="muted">
        {verb.translation}
      </AppText>
    </Card>
  );
}
