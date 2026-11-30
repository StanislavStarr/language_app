import type { StudySession } from '@/entities/study-session';
import { AppText } from '@/shared/ui';

import { useStudyFlow } from '../model/use-study-flow';
import { CompletionGate } from './completion-gate';
import { StudyStage } from './study-stage';

type Props = {
  session: StudySession;
};

export function VocabularyFlow({ session }: Props) {
  const [state, dispatch] = useStudyFlow(session);
  const position = `${String(state.itemIndex + 1)} из ${String(state.words.length)}`;

  return (
    <CompletionGate session={session} finished={state.finished}>
      {state.stage === 'matching' ? null : <AppText tone="muted">{`Слово ${position}`}</AppText>}
      <StudyStage state={state} dispatch={dispatch} />
    </CompletionGate>
  );
}
