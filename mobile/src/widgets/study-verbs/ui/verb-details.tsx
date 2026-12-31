import type { StudyVerb } from '@/entities/study-session';
import { AppText, Card } from '@/shared/ui';

import { VerbForms } from './verb-forms';

type Props = {
  verb: StudyVerb;
};

export function VerbDetails({ verb }: Props) {
  const same = verb.past_simple === verb.past_participle;

  return (
    <>
      <AppText variant="heading">{verb.translation}</AppText>
      <VerbForms verb={verb} />
      {same ? (
        <Card tone="accent">
          <AppText variant="title">Две формы совпадают</AppText>
          <AppText tone="muted">{`Past Simple и Past Participle: ${verb.past_simple}.`}</AppText>
        </Card>
      ) : null}
    </>
  );
}
