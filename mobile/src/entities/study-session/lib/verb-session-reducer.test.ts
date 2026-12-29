import { studyVerb, verbSession } from '@/shared/testing';

import type { StudySession } from '../model/types';
import type { VerbAction, VerbState } from '../model/verb-state';
import { createVerbState } from './create-verb-state';
import { suitcaseExpected, suitcaseRound } from './suitcase-round';
import { toVerbProgress } from './to-verb-progress';
import { verbSessionReducer } from './verb-session-reducer';

function run(state: VerbState, ...actions: VerbAction[]): VerbState {
  return actions.reduce(verbSessionReducer, state);
}

function stateAt(
  stage: StudySession['current_stage'],
  stageState: Partial<NonNullable<StudySession['stage_state']>> = {},
  overrides: Partial<StudySession> = {},
): VerbState {
  return createVerbState(
    verbSession({
      current_stage: stage,
      stage_state: { item_index: 0, attempts: 0, matched_item_ids: [], ...stageState },
      ...overrides,
    }),
  );
}

const submit = (...answers: string[]): VerbAction => ({ type: 'submit', answers });
const next: VerbAction = { type: 'next' };

describe('verb stages', () => {
  it('walks through introduction, forms and past simple and then finishes', () => {
    const start = createVerbState(verbSession());

    const afterIntroduction = run(start, next, next);
    const afterForms = run(
      afterIntroduction,
      submit('went', 'gone'),
      next,
      submit('took', 'taken'),
      next,
    );
    const end = run(afterForms, submit('went'), next, submit('took'), next);

    expect(afterIntroduction).toMatchObject({ stage: 'forms', itemIndex: 0 });
    expect(afterForms).toMatchObject({ stage: 'past_simple', itemIndex: 0 });
    expect(end.finished).toBe(true);
  });

  it('waits for the learner to confirm a correct answer', () => {
    const state = run(stateAt('forms'), submit('went', 'gone'));

    expect(state.answerStatus).toBe('correct');
    expect(run(state, submit('x', 'y'))).toBe(state);
  });

  it('needs both forms to be right and counts one attempt for the pair', () => {
    const state = run(stateAt('forms'), submit('went', 'goed'));

    expect(state).toMatchObject({ attempts: 1, answerStatus: 'answering' });
  });

  it('reveals the answer after three mistakes and does not repeat the verb', () => {
    const state = run(stateAt('forms'), submit('a', 'b'), submit('a', 'b'), submit('a', 'b'));

    expect(state).toMatchObject({ attempts: 3, answerStatus: 'revealed' });
    expect(run(state, next)).toMatchObject({
      itemIndex: 1,
      attempts: 0,
      answerStatus: 'answering',
    });
  });

  it('ignores blank fields without spending an attempt', () => {
    const state = stateAt('forms');

    expect(run(state, submit('went', '  '))).toBe(state);
    expect(run(state, submit('went'))).toMatchObject({ attempts: 1 });
  });

  it('does not move on while the learner is still answering', () => {
    const state = stateAt('past_simple');

    expect(run(state, next)).toBe(state);
  });

  it('accepts any of the variants and ignores case and spaces', () => {
    const verbs = [studyVerb({ base: 'be', past_simple: 'was / were', past_participle: 'been' })];
    const state = stateAt('past_simple', {}, { verbs });

    expect(run(state, submit(' WERE ')).answerStatus).toBe('correct');
    expect(run(state, submit('was')).answerStatus).toBe('correct');
    expect(run(state, submit('was / were'))).toMatchObject({ attempts: 1 });
  });

  it('ignores actions once finished', () => {
    const finished = createVerbState(verbSession({ status: 'completed' }));

    expect(run(finished, next, submit('a'))).toBe(finished);
  });
});

describe('restoring a verb session', () => {
  it('resumes at the saved stage, verb and attempts', () => {
    expect(stateAt('forms', { item_index: 1, attempts: 2 })).toMatchObject({
      stage: 'forms',
      itemIndex: 1,
      attempts: 2,
      answerStatus: 'answering',
    });
  });

  it('shows the answer again when all attempts were used', () => {
    expect(stateAt('past_simple', { attempts: 3 }).answerStatus).toBe('revealed');
  });

  it('keeps the index inside the session and drops attempts in the introduction', () => {
    expect(stateAt('introduction', { item_index: 9, attempts: 2 })).toMatchObject({
      itemIndex: 1,
      attempts: 0,
    });
  });

  it('starts from the beginning for a stage that belongs to words', () => {
    expect(stateAt('matching')).toMatchObject({ stage: 'introduction', itemIndex: 0 });
  });

  it('is finished when the session is not active or has no verbs', () => {
    expect(createVerbState(verbSession({ status: 'completed' })).finished).toBe(true);
    expect(createVerbState(verbSession({ verbs: [] })).finished).toBe(true);
  });
});

describe('toVerbProgress', () => {
  it('serialises the position without matched pairs', () => {
    expect(toVerbProgress(stateAt('forms', { item_index: 1, attempts: 2 }))).toEqual({
      current_stage: 'forms',
      stage_state: { item_index: 1, attempts: 2, matched_item_ids: [] },
    });
  });
});

describe('suitcase stage', () => {
  const stages: StudySession['stages'] = ['introduction', 'suitcase', 'forms', 'past_simple'];

  function suitcaseState(stageState: Partial<NonNullable<StudySession['stage_state']>> = {}) {
    return stateAt('suitcase', stageState, { stages });
  }

  function rightAnswers(state: VerbState): string[] {
    const verb = state.verbs[state.itemIndex];
    return verb ? suitcaseExpected(suitcaseRound(verb, state.seed)) : [];
  }

  it('goes from the introduction to the suitcase and then to the forms', () => {
    const afterIntro = run(createVerbState(verbSession({ stages })), next, next);
    const firstDone = run(afterIntro, submit(...rightAnswers(afterIntro)), next);
    const secondDone = run(firstDone, submit(...rightAnswers(firstDone)), next);

    expect(afterIntro.stage).toBe('suitcase');
    expect(firstDone).toMatchObject({ stage: 'suitcase', itemIndex: 1 });
    expect(secondDone).toMatchObject({ stage: 'forms', itemIndex: 0 });
  });

  it('accepts two right choices', () => {
    const state = suitcaseState();

    expect(run(state, submit(...rightAnswers(state))).answerStatus).toBe('correct');
  });

  it('counts a wrong pair as an attempt and reveals the answer after three', () => {
    const state = suitcaseState();
    const [first = ''] = rightAnswers(state);

    const once = run(state, submit(first, 'zzz'));
    const thrice = run(once, submit(first, 'zzz'), submit(first, 'zzz'));

    expect(once).toMatchObject({ attempts: 1, answerStatus: 'answering' });
    expect(thrice).toMatchObject({ attempts: 3, answerStatus: 'revealed' });
  });

  it('does not move on before the answer and shows it on request', () => {
    const state = suitcaseState();

    expect(run(state, next)).toBe(state);
    const revealed = run(state, { type: 'reveal' });
    expect(revealed).toMatchObject({ answerStatus: 'revealed', attempts: 3 });
    expect(run(revealed, next)).toMatchObject({ itemIndex: 1, answerStatus: 'answering' });
  });

  it('restores a revealed answer after the session is reopened', () => {
    const revealed = run(suitcaseState(), { type: 'reveal' });

    const reopened = stateAt(
      'suitcase',
      { item_index: revealed.itemIndex, attempts: revealed.attempts },
      { stages },
    );

    expect(reopened.answerStatus).toBe('revealed');
  });

  it('does not reveal outside a practice stage', () => {
    const start = createVerbState(verbSession({ stages }));

    expect(run(start, { type: 'reveal' })).toBe(start);
  });

  it('restores the suitcase stage with its attempts and falls back when the session does not have it', () => {
    expect(suitcaseState({ item_index: 1, attempts: 2 })).toMatchObject({
      stage: 'suitcase',
      itemIndex: 1,
      attempts: 2,
    });
    expect(stateAt('suitcase').stage).toBe('introduction');
  });
});
