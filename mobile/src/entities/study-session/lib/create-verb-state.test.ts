import { verbSession } from '@/shared/testing';

import { createVerbState } from './create-verb-state';
import { toVerbProgress } from './to-verb-progress';

describe('createVerbState', () => {
  it('starts a new session at the introduction of the first verb', () => {
    const state = createVerbState(verbSession());

    expect(state).toMatchObject({
      stage: 'introduction',
      itemIndex: 0,
      attempts: 0,
      finished: false,
    });
  });

  it('restores the saved stage, verb and attempts', () => {
    const state = createVerbState(
      verbSession({
        current_stage: 'past_simple',
        stage_state: { item_index: 1, attempts: 2, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({ stage: 'past_simple', itemIndex: 1, attempts: 2 });
    expect(state.answerStatus).toBe('answering');
  });

  it('shows the answer when every attempt was already spent', () => {
    const state = createVerbState(
      verbSession({
        current_stage: 'forms',
        stage_state: { item_index: 0, attempts: 3, matched_item_ids: [] },
      }),
    );

    expect(state.answerStatus).toBe('revealed');
  });

  it('keeps a saved position inside the verbs and ignores attempts of the introduction', () => {
    const state = createVerbState(
      verbSession({
        current_stage: 'introduction',
        stage_state: { item_index: 99, attempts: 2, matched_item_ids: [] },
      }),
    );

    expect(state.itemIndex).toBe(1);
    expect(state.attempts).toBe(0);
  });

  it('falls back to the introduction for a stage that verbs do not have', () => {
    const state = createVerbState(verbSession({ current_stage: 'matching' }));

    expect(state.stage).toBe('introduction');
  });

  it('is finished when the session is no longer active or has no verbs', () => {
    expect(createVerbState(verbSession({ status: 'completed' })).finished).toBe(true);
    expect(createVerbState(verbSession({ verbs: [] })).finished).toBe(true);
  });
});

describe('toVerbProgress', () => {
  it('saves the stage, the verb and the attempts', () => {
    const state = createVerbState(
      verbSession({
        current_stage: 'forms',
        stage_state: { item_index: 1, attempts: 2, matched_item_ids: [] },
      }),
    );

    expect(toVerbProgress(state)).toEqual({
      current_stage: 'forms',
      stage_state: { item_index: 1, attempts: 2, matched_item_ids: [] },
    });
  });
});
