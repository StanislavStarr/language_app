import type { StudySession, StudyStage } from '../model/types';

export const STUDY_STAGE_LABEL: Record<StudyStage, string> = {
  introduction: 'Знакомство',
  matching: 'Сопоставление',
  sentence: 'Вставь слово',
  definition: 'Вспомни слово',
  vanish: 'Что исчезло?',
  suitcase: 'Код чемодана',
  assemble: 'Собери слово',
  forms: 'Три формы',
  past_simple: 'Вспомни формы',
};

export type StudyStageStep = { label: string; step: number; total: number };

type StageProgress = {
  stages: readonly StudyStage[];
  current_stage: StudySession['current_stage'];
};

export function studyStageStep(session: StageProgress): StudyStageStep {
  const index = session.stages.indexOf(session.current_stage);
  return {
    label: STUDY_STAGE_LABEL[session.current_stage],
    step: Math.max(index, 0) + 1,
    total: session.stages.length,
  };
}
