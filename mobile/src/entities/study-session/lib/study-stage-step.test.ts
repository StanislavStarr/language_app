import type { StudySession } from '../model/types';
import { studyStageStep } from './study-stage-step';

function session(kind: StudySession['kind'], stage: StudySession['current_stage']) {
  return { kind, current_stage: stage };
}

describe('studyStageStep', () => {
  it('numbers the vocabulary stages out of four', () => {
    expect(studyStageStep(session('vocabulary', 'matching'))).toEqual({
      label: 'Сопоставление',
      step: 2,
      total: 4,
    });
    expect(studyStageStep(session('vocabulary', 'definition')).step).toBe(4);
  });

  it('numbers the verb stages out of three', () => {
    expect(studyStageStep(session('irregular_verbs', 'past_simple'))).toEqual({
      label: 'Вспомни формы',
      step: 3,
      total: 3,
    });
  });
});
