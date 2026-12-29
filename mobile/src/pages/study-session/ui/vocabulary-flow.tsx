import { type StudySession, studyStageStep, type StudyState } from '@/entities/study-session';
import { Screen, StepHeader } from '@/shared/ui';

import { useStudyFlow } from '../model/use-study-flow';
import { CompletionGate } from './completion-gate';
import { StudyMenu } from './study-menu';
import { StudyStage } from './study-stage';

type Props = {
  session: StudySession;
};

const STAGE_TITLE: Partial<Record<StudyState['stage'], string>> = {
  matching: 'сопоставление',
};

function headerOf(state: StudyState) {
  const { step, total } = studyStageStep({ stages: state.stages, current_stage: state.stage });
  const words = state.words.length;
  const position = `${String(state.itemIndex + 1)} / ${String(words)}`;
  const stageInside =
    state.stage === 'matching' ? state.matchedIds.length / words : state.itemIndex / words;
  const value = (step - 1 + stageInside) / total;
  if (state.stage === 'introduction') {
    return {
      left: `${position} слов`,
      right: `Этап ${String(step)} / ${String(total)}`,
      value,
    };
  }
  const title = STAGE_TITLE[state.stage];
  return {
    left: `Этап ${String(step)} из ${String(total)} · ${title ?? `слово ${position}`}`,
    right: undefined,
    value,
  };
}

export function VocabularyFlow({ session }: Props) {
  const [state, dispatch] = useStudyFlow(session);
  const header = headerOf(state);

  return (
    <CompletionGate session={session} finished={state.finished}>
      <Screen belowHeader>
        <StudyMenu sessionId={session.id} />
        <StepHeader
          left={header.left}
          right={header.right}
          value={header.value}
          accessibilityLabel={header.left}
        />
        <StudyStage state={state} dispatch={dispatch} />
      </Screen>
    </CompletionGate>
  );
}
