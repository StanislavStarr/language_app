import { studyItem, studySession } from '@/shared/testing';

import { createStudyState } from './create-study-state';
import { activeStages, enterStage, nextStageAfter } from './stage-flow';

const withSentence = studyItem({ id: 'w1', position: 0 });
const withoutSentence = studyItem({ id: 'w2', position: 1, text: 'river', sentence: null });

const STAGES = ['introduction', 'matching', 'sentence', 'definition'] as const;

describe('activeStages', () => {
  it('keeps the order chosen for the session', () => {
    expect(
      activeStages(['introduction', 'definition', 'sentence', 'matching'], [withSentence]),
    ).toEqual(['introduction', 'definition', 'sentence', 'matching']);
  });

  it('keeps every stage when at least one word has a sentence', () => {
    expect(activeStages(STAGES, [withSentence, withoutSentence])).toEqual([
      'introduction',
      'matching',
      'sentence',
      'definition',
    ]);
  });

  it('skips the sentence stage when no word has one', () => {
    expect(activeStages(STAGES, [withoutSentence])).toEqual([
      'introduction',
      'matching',
      'definition',
    ]);
  });
});

describe('enterStage', () => {
  it('starts the sentence stage at the first word that has a sentence and resets the attempts', () => {
    const state = createStudyState(
      studySession({
        items: [withoutSentence, { ...withSentence, id: 'w3', position: 1 }],
        matching_order: ['w3', 'w2'],
      }),
    );

    const entered = enterStage({ ...state, attempts: 2, matchedIds: ['w2'] }, 'sentence');

    expect(entered.stage).toBe('sentence');
    expect(entered.itemIndex).toBe(1);
    expect(entered.attempts).toBe(0);
    expect(entered.matchedIds).toEqual([]);
    expect(entered.answerStatus).toBe('answering');
  });
});

describe('nextStageAfter', () => {
  it('moves to the following stage and ends after the last one', () => {
    const state = createStudyState(studySession());

    expect(nextStageAfter({ ...state, stage: 'introduction' })).toBe('matching');
    expect(nextStageAfter({ ...state, stage: 'definition' })).toBeNull();
  });
});
