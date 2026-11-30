import type { StudySession } from '@/entities/study-session';

import { VerbFlow } from './verb-flow';
import { VocabularyFlow } from './vocabulary-flow';

type Props = {
  session: StudySession;
};

export function StudyFlow({ session }: Props) {
  return session.kind === 'vocabulary' ? (
    <VocabularyFlow session={session} />
  ) : (
    <VerbFlow session={session} />
  );
}
