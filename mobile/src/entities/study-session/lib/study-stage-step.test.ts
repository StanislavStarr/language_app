import { studyStageStep } from './study-stage-step';

const VOCABULARY = ['introduction', 'matching', 'sentence', 'definition'] as const;
const SHUFFLED = ['introduction', 'definition', 'matching', 'sentence'] as const;
const VERBS = ['introduction', 'forms', 'past_simple'] as const;

describe('studyStageStep', () => {
  it('numbers the vocabulary stages out of four', () => {
    expect(studyStageStep({ stages: VOCABULARY, current_stage: 'matching' })).toEqual({
      label: 'Сопоставление',
      step: 2,
      total: 4,
    });
    expect(studyStageStep({ stages: VOCABULARY, current_stage: 'definition' }).step).toBe(4);
  });

  it('numbers the stages in the order chosen for the session', () => {
    expect(studyStageStep({ stages: SHUFFLED, current_stage: 'definition' }).step).toBe(2);
    expect(studyStageStep({ stages: SHUFFLED, current_stage: 'sentence' }).step).toBe(4);
  });

  it('numbers the verb stages out of three', () => {
    expect(studyStageStep({ stages: VERBS, current_stage: 'past_simple' })).toEqual({
      label: 'Вспомни формы',
      step: 3,
      total: 3,
    });
  });
});
