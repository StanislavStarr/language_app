import type { StudyVerb } from '@/entities/study-session';
import { Button, PinnedLayout } from '@/shared/ui';

import { VerbDetails } from './verb-details';

type Props = {
  verb: StudyVerb;
  onNext: () => void;
};

export function StudyVerbIntroduction({ verb, onNext }: Props) {
  return (
    <PinnedLayout
      content={<VerbDetails verb={verb} />}
      actions={<Button label="Дальше" onPress={onNext} />}
    />
  );
}
