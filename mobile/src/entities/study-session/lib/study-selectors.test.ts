import { studySession } from '@/shared/testing';

import { createStudyState } from './create-study-state';
import { attemptsLeft, canAdvance, currentWord, expectedAnswer } from './study-selectors';
import { studySessionReducer } from './study-session-reducer';

const at = (stage: 'introduction' | 'matching' | 'sentence' | 'definition') =>
  createStudyState(studySession({ current_stage: stage }));

describe('study selectors', () => {
  it('finds the word being studied', () => {
    expect(currentWord(at('introduction'))?.id).toBe('w1');
  });

  it('expects the blanked word in the sentence stage and the word itself in the definition stage', () => {
    expect(expectedAnswer(at('sentence'))).toBe('bank');
    expect(expectedAnswer(at('definition'))).toBe('bank');
  });

  it('expects nothing to be typed in the introduction and in matching', () => {
    expect(expectedAnswer(at('introduction'))).toBeNull();
    expect(expectedAnswer(at('matching'))).toBeNull();
  });

  it('counts the attempts left', () => {
    const wrong = studySessionReducer(at('definition'), { type: 'submit', answer: 'x' });

    expect(attemptsLeft(at('definition'))).toBe(3);
    expect(attemptsLeft(wrong)).toBe(2);
  });

  it('lets the player go on from the introduction at any time', () => {
    expect(canAdvance(at('introduction'))).toBe(true);
  });

  it('lets the player go on only after an answer or the shown solution', () => {
    const answered = studySessionReducer(at('definition'), { type: 'submit', answer: 'bank' });

    expect(canAdvance(at('definition'))).toBe(false);
    expect(canAdvance(answered)).toBe(true);
  });

  it('lets the player go on from matching only when every pair is found', () => {
    const everything = ['w1', 'w2', 'w3'].reduce(
      (state, id) =>
        studySessionReducer(studySessionReducer(state, { type: 'selectLeft', id }), {
          type: 'selectRight',
          id,
        }),
      at('matching'),
    );

    expect(canAdvance(at('matching'))).toBe(false);
    expect(canAdvance(everything)).toBe(true);
  });

  it('cannot go on once the session is over', () => {
    expect(canAdvance(createStudyState(studySession({ status: 'completed' })))).toBe(false);
  });
});

describe('study selectors on a session without words', () => {
  it('has no current word and expects nothing', () => {
    const empty = createStudyState(studySession({ items: [], matching_order: [] }));

    expect(currentWord(empty)).toBeNull();
    expect(expectedAnswer({ ...empty, stage: 'definition' })).toBeNull();
  });
});
