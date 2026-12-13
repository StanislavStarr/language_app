import type { StudyVerb } from '@/entities/study-session';
import { Button, PinnedLayout } from '@/shared/ui';

import { VerbForms } from './verb-forms';

type Props = {
  verb: StudyVerb;
  onNext: () => void;
};

export function StudyVerbIntroduction({ verb, onNext }: Props) {
  return (
    <PinnedLayout
      content={<VerbForms verb={verb} />}
      actions={<Button label="Дальше" onPress={onNext} />}
    />
  );
}
