import { VOCABULARY_STAGES } from '../config/stages';
import { VERB_STAGES } from '../config/verb-stages';
import type { StudySession, StudyStage } from '../model/types';

export const STUDY_STAGE_LABEL: Record<StudyStage, string> = {
  introduction: 'Знакомство',
  matching: 'Сопоставление',
  sentence: 'Вставь слово',
  definition: 'Вспомни слово',
  forms: 'Три формы',
  past_simple: 'Вспомни формы',
};

export type StudyStageStep = { label: string; step: number; total: number };

export function studyStageStep(
  session: Pick<StudySession, 'kind' | 'current_stage'>,
): StudyStageStep {
  const stages: readonly StudyStage[] =
    session.kind === 'irregular_verbs' ? VERB_STAGES : VOCABULARY_STAGES;
  const index = stages.indexOf(session.current_stage);
  return {
    label: STUDY_STAGE_LABEL[session.current_stage],
    step: Math.max(index, 0) + 1,
    total: stages.length,
  };
}
