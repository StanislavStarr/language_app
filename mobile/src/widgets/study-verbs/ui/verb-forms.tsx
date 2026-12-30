import type { StudyVerb } from '@/entities/study-session';

import { VerbFormRow } from './verb-form-row';

type Props = {
  verb: StudyVerb;
};

export function VerbForms({ verb }: Props) {
  return (
    <>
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
    </>
  );
}
