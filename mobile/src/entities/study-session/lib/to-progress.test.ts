import { studySession } from '@/shared/testing';

import type { StudyAction } from '../model/study-state';
import { createStudyState } from './create-study-state';
import { studySessionReducer } from './study-session-reducer';
import { toProgress } from './to-progress';

function run(session = studySession(), ...actions: StudyAction[]) {
  return actions.reduce(studySessionReducer, createStudyState(session));
}

describe('toProgress', () => {
  it('describes a fresh session', () => {
    expect(toProgress(run())).toEqual({
      current_stage: 'introduction',
      stage_state: { item_index: 0, attempts: 0, matched_item_ids: [] },
    });
  });

  it('carries the matched pairs', () => {
    const state = run(
      studySession({ current_stage: 'matching' }),
      { type: 'selectLeft', id: 'w2' },
      { type: 'selectRight', id: 'w2' },
    );

    expect(toProgress(state).stage_state.matched_item_ids).toEqual(['w2']);
  });

  it('carries the word index and the attempts of a typed stage', () => {
    const state = run(
      studySession({ current_stage: 'definition' }),
      { type: 'submit', answer: 'bank' },
      { type: 'next' },
      { type: 'submit', answer: 'oops' },
    );

    expect(toProgress(state)).toEqual({
      current_stage: 'definition',
      stage_state: { item_index: 1, attempts: 1, matched_item_ids: [] },
    });
  });

  it('is what createStudyState restores from, so a session can be resumed anywhere', () => {
    const played = run(
      studySession({ current_stage: 'definition' }),
      { type: 'submit', answer: 'x' },
      { type: 'submit', answer: 'y' },
    );

    const resumed = createStudyState(studySession({ ...toProgress(played) }));

    expect(resumed).toMatchObject({
      stage: played.stage,
      itemIndex: played.itemIndex,
      attempts: played.attempts,
      answerStatus: played.answerStatus,
    });
  });

  it('never goes back to an earlier stage as the session moves on', () => {
    const order = ['introduction', 'matching', 'sentence', 'definition'];
    let state = createStudyState(studySession());
    const seen: number[] = [];
    const actions: StudyAction[] = [
      { type: 'next' },
      { type: 'next' },
      { type: 'next' },
      { type: 'selectLeft', id: 'w1' },
      { type: 'selectRight', id: 'w1' },
    ];
    for (const action of actions) {
      state = studySessionReducer(state, action);
      seen.push(order.indexOf(toProgress(state).current_stage));
    }

    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });
});

describe('resuming after a right answer', () => {
  it('shows the same word again, because only moving on is saved as progress', () => {
    const answered = run(
      studySession({ current_stage: 'definition' }),
      { type: 'submit', answer: 'x' },
      { type: 'submit', answer: 'bank' },
    );

    const resumed = createStudyState(studySession({ ...toProgress(answered) }));

    expect(answered.answerStatus).toBe('correct');
    expect(resumed).toMatchObject({ itemIndex: 0, attempts: 1, answerStatus: 'answering' });
  });
});
