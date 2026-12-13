import type { StudyVerb } from '@/entities/study-session';
import { AppText, Card } from '@/shared/ui';

import { VerbFormRow } from './verb-form-row';

type Props = {
  verb: StudyVerb;
};

export function VerbForms({ verb }: Props) {
  const same = verb.past_simple === verb.past_participle;

  return (
    <>
      <AppText variant="heading">{verb.translation}</AppText>
      <VerbFormRow title="Base" form={verb.base} audioUrl={verb.base_audio_url} />
      <VerbFormRow
        title="Past Simple"
        form={verb.past_simple}
        audioUrl={verb.past_simple_audio_url}
      />
      <VerbFormRow
        title="Past Participle"
        form={verb.past_participle}
        audioUrl={verb.past_participle_audio_url}
      />
      {same ? (
        <Card tone="accent">
          <AppText variant="title">Две формы совпадают</AppText>
          <AppText tone="muted">{`Past Simple и Past Participle: ${verb.past_simple}.`}</AppText>
        </Card>
      ) : null}
    </>
  );
}
