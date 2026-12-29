import { studyItem, studySession, studyWords } from '@/shared/testing';

import type { StudyAction, StudyState } from '../model/study-state';
import type { StudySession } from '../model/types';
import { createStudyState } from './create-study-state';
import { canAdvance } from './study-selectors';
import { studySessionReducer } from './study-session-reducer';

function run(state: StudyState, ...actions: StudyAction[]): StudyState {
  return actions.reduce(studySessionReducer, state);
}

function stateAt(
  stage: StudySession['current_stage'],
  overrides: Partial<StudySession> = {},
  stageState: Partial<NonNullable<StudySession['stage_state']>> = {},
): StudyState {
  return createStudyState(
    studySession({
      current_stage: stage,
      stage_state: { item_index: 0, attempts: 0, matched_item_ids: [], ...stageState },
      ...overrides,
    }),
  );
}

const pair = (id: string): StudyAction[] => [
  { type: 'selectLeft', id },
  { type: 'selectRight', id },
];

describe('introduction', () => {
  it('walks through the words and then enters matching', () => {
    const start = createStudyState(studySession());

    const afterFirst = run(start, { type: 'next' });
    const afterThird = run(afterFirst, { type: 'next' }, { type: 'next' });

    expect(afterFirst).toMatchObject({ stage: 'introduction', itemIndex: 1 });
    expect(afterThird).toMatchObject({ stage: 'matching', matchedIds: [], itemIndex: 0 });
  });

  it('ignores answers and pair choices', () => {
    const start = createStudyState(studySession());

    const after = run(start, { type: 'submit', answer: 'bank' }, { type: 'selectLeft', id: 'w1' });

    expect(after).toEqual(start);
  });
});

describe('matching', () => {
  const matching = () => stateAt('matching');

  it('keeps a correct pair and clears the choice', () => {
    const after = run(matching(), ...pair('w1'));

    expect(after).toMatchObject({
      matchedIds: ['w1'],
      pairResult: 'matched',
      selection: { leftId: null, rightId: null },
    });
  });

  it('works whichever side is chosen first', () => {
    const after = run(
      matching(),
      { type: 'selectRight', id: 'w2' },
      { type: 'selectLeft', id: 'w2' },
    );

    expect(after.matchedIds).toEqual(['w2']);
  });

  it('rejects a wrong pair, clears the choice and keeps the progress', () => {
    const after = run(matching(), ...pair('w1'), { type: 'selectLeft', id: 'w1' });
    const wrong = run(after, { type: 'selectLeft', id: 'w2' }, { type: 'selectRight', id: 'w3' });

    expect(wrong).toMatchObject({
      matchedIds: ['w1'],
      pairResult: 'mismatch',
      selection: { leftId: null, rightId: null },
    });
  });

  it('lets the player change a choice before the pair is complete', () => {
    const after = run(
      matching(),
      { type: 'selectLeft', id: 'w1' },
      { type: 'selectLeft', id: 'w2' },
    );

    expect(after.selection).toEqual({ leftId: 'w2', rightId: null });
  });

  it('takes a repeated choice of the same card back', () => {
    const after = run(
      matching(),
      { type: 'selectLeft', id: 'w1' },
      { type: 'selectLeft', id: 'w1' },
    );

    expect(after.selection).toEqual({ leftId: null, rightId: null });
  });

  it('ignores cards that are already matched', () => {
    const after = run(matching(), ...pair('w1'));

    const again = run(after, { type: 'selectLeft', id: 'w1' }, { type: 'selectRight', id: 'w1' });

    expect(again.matchedIds).toEqual(['w1']);
    expect(again.selection).toEqual({ leftId: null, rightId: null });
  });

  it('ignores cards that are not in the session', () => {
    const after = run(matching(), { type: 'selectLeft', id: 'ghost' });

    expect(after.selection).toEqual({ leftId: null, rightId: null });
  });

  it('does not move on until every pair is found', () => {
    const half = run(matching(), ...pair('w1'));

    expect(run(half, { type: 'next' })).toEqual(half);
  });

  it('moves on to the sentence stage once every pair is found', () => {
    const done = run(matching(), ...pair('w1'), ...pair('w2'), ...pair('w3'));

    const after = run(done, { type: 'next' });

    expect(done.matchedIds).toHaveLength(3);
    expect(after).toMatchObject({
      stage: 'sentence',
      itemIndex: 0,
      matchedIds: [],
      pairResult: null,
    });
  });

  it('forgets the last result when a new choice starts', () => {
    const after = run(matching(), ...pair('w1'), { type: 'selectLeft', id: 'w2' });

    expect(after.pairResult).toBeNull();
  });

  it('ignores answers', () => {
    const start = matching();

    expect(run(start, { type: 'submit', answer: 'bank' })).toEqual(start);
  });
});

describe('typed stages', () => {
  const sentence = () => stateAt('sentence');
  const definition = () => stateAt('definition');

  it('accepts the right answer and waits for the next step', () => {
    const after = run(sentence(), { type: 'submit', answer: ' Bank ' });

    expect(after).toMatchObject({ answerStatus: 'correct', attempts: 0, itemIndex: 0 });
  });

  it('counts a wrong answer and lets the player try again', () => {
    const after = run(sentence(), { type: 'submit', answer: 'bunk' });

    expect(after).toMatchObject({ answerStatus: 'answering', attempts: 1 });
  });

  it('reveals the answer after the third mistake', () => {
    const after = run(
      sentence(),
      { type: 'submit', answer: 'a' },
      { type: 'submit', answer: 'b' },
      { type: 'submit', answer: 'c' },
    );

    expect(after).toMatchObject({ answerStatus: 'revealed', attempts: 3 });
  });

  it('accepts no more answers once the answer is shown', () => {
    const revealed = run(
      sentence(),
      { type: 'submit', answer: 'a' },
      { type: 'submit', answer: 'b' },
      { type: 'submit', answer: 'c' },
    );

    expect(run(revealed, { type: 'submit', answer: 'bank' })).toEqual(revealed);
  });

  it('accepts a right answer on the third attempt', () => {
    const after = run(
      sentence(),
      { type: 'submit', answer: 'a' },
      { type: 'submit', answer: 'b' },
      { type: 'submit', answer: 'bank' },
    );

    expect(after).toMatchObject({ answerStatus: 'correct', attempts: 2 });
  });

  it('does not spend an attempt on an empty answer', () => {
    const start = sentence();

    expect(run(start, { type: 'submit', answer: '   ' })).toEqual(start);
  });

  it('does not move on before the word is answered', () => {
    const start = sentence();

    expect(run(start, { type: 'next' })).toEqual(start);
    expect(run(start, { type: 'submit', answer: 'x' }, { type: 'next' }).itemIndex).toBe(0);
  });

  it('moves on after a right answer and starts fresh on the next word', () => {
    const items = [
      studyItem(),
      studyItem({
        id: 'w2',
        position: 1,
        text: 'river',
        sentence: { text: 'The _____.', answer: 'river' },
      }),
    ];
    const start = stateAt('sentence', { items });

    const after = run(
      start,
      { type: 'submit', answer: 'x' },
      { type: 'submit', answer: 'bank' },
      { type: 'next' },
    );

    expect(after).toMatchObject({
      stage: 'sentence',
      itemIndex: 1,
      attempts: 0,
      answerStatus: 'answering',
    });
  });

  it('moves on after the answer was revealed', () => {
    const items = [
      studyItem(),
      studyItem({
        id: 'w2',
        position: 1,
        text: 'river',
        sentence: { text: 'The _____.', answer: 'river' },
      }),
    ];
    const revealed = run(
      stateAt('sentence', { items }),
      { type: 'submit', answer: 'a' },
      { type: 'submit', answer: 'b' },
      { type: 'submit', answer: 'c' },
    );

    expect(run(revealed, { type: 'next' })).toMatchObject({ itemIndex: 1, attempts: 0 });
  });

  it('skips words without a sentence in the sentence stage, phrases included', () => {
    const done = run(sentence(), { type: 'submit', answer: 'bank' }, { type: 'next' });

    expect(done).toMatchObject({ stage: 'definition', itemIndex: 0 });
  });

  it('checks the definition stage against the word itself, phrases included', () => {
    const phrase = stateAt('definition', {}, { item_index: 2 });

    const after = run(phrase, { type: 'submit', answer: 'Look  forward to' });

    expect(after.answerStatus).toBe('correct');
  });

  it('goes through every word of the definition stage and then finishes', () => {
    let state = definition();
    for (const answer of ['bank', 'river', 'look forward to']) {
      state = run(state, { type: 'submit', answer }, { type: 'next' });
    }

    expect(state.finished).toBe(true);
  });
});

describe('a whole session', () => {
  it('walks through all four stages and finishes', () => {
    let state = createStudyState(studySession());
    state = run(state, { type: 'next' }, { type: 'next' }, { type: 'next' });
    state = run(state, ...pair('w1'), ...pair('w2'), ...pair('w3'), { type: 'next' });
    state = run(state, { type: 'submit', answer: 'bank' }, { type: 'next' });
    for (const answer of ['bank', 'river', 'look forward to']) {
      state = run(state, { type: 'submit', answer }, { type: 'next' });
    }

    expect(state.finished).toBe(true);
  });

  it('skips the sentence stage entirely when there are no sentences', () => {
    const items = [
      studyItem({ sentence: null }),
      studyItem({ id: 'w2', position: 1, sentence: null }),
    ];
    let state = createStudyState(studySession({ items, matching_order: ['w2', 'w1'] }));
    state = run(state, { type: 'next' }, { type: 'next' });
    state = run(state, ...pair('w1'), ...pair('w2'), { type: 'next' });

    expect(state.stage).toBe('definition');
  });

  it('accepts no actions after the end', () => {
    const done = createStudyState(studySession({ status: 'completed' }));

    expect(run(done, { type: 'next' }, { type: 'submit', answer: 'bank' })).toEqual(done);
  });
});

describe('immutability', () => {
  it('never changes the state it was given', () => {
    const frozen = Object.freeze(stateAt('sentence'));
    const actions: StudyAction[] = [
      { type: 'submit', answer: 'x' },
      { type: 'submit', answer: 'bank' },
      { type: 'next' },
      { type: 'selectLeft', id: 'w1' },
    ];

    for (const action of actions) {
      expect(() => studySessionReducer(frozen, action)).not.toThrow();
    }
    expect(frozen).toEqual(stateAt('sentence'));
  });

  it('does not touch the session it was created from', () => {
    const session = studySession();
    const snapshot = JSON.stringify(session);

    createStudyState(session);

    expect(JSON.stringify(session)).toBe(snapshot);
  });
});

describe('vanish', () => {
  const words = studyWords(5);

  function vanishState(): StudyState {
    return stateAt('vanish', { items: words, stages: ['introduction', 'vanish', 'definition'] });
  }

  function hiddenTranslation(state: StudyState): string {
    return words.find((word) => word.id === state.vanish?.hiddenId)?.translation ?? '';
  }

  it('starts with the words shown and nothing hidden', () => {
    expect(vanishState()).toMatchObject({ stage: 'vanish', vanish: { phase: 'memorize' } });
  });

  it('hides the word once and keeps the cells in place', () => {
    const start = vanishState();

    const hidden = run(start, { type: 'hideWord' });
    const again = run(hidden, { type: 'hideWord' });

    expect(hidden.vanish).toMatchObject({ phase: 'hidden', hiddenId: start.vanish?.hiddenId });
    expect(hidden.vanish?.shownIds).toEqual(start.vanish?.shownIds);
    expect(again).toBe(hidden);
  });

  it('ignores an answer before the word is hidden or outside the options', () => {
    const start = vanishState();
    const hidden = run(start, { type: 'hideWord' });

    expect(run(start, { type: 'chooseTranslation', answer: hiddenTranslation(start) })).toBe(start);
    expect(run(hidden, { type: 'chooseTranslation', answer: 'нет такого' })).toBe(hidden);
  });

  it('keeps the first answer', () => {
    const hidden = run(vanishState(), { type: 'hideWord' });
    const right = hiddenTranslation(hidden);
    const wrong = hidden.vanish?.options.find((option) => option !== right) ?? '';

    const answered = run(hidden, { type: 'chooseTranslation', answer: wrong });
    const second = run(answered, { type: 'chooseTranslation', answer: right });

    expect(answered.vanish).toMatchObject({ phase: 'answered', chosen: wrong });
    expect(second).toBe(answered);
  });

  it('does not move on before the answer and moves to the next stage after it', () => {
    const hidden = run(vanishState(), { type: 'hideWord' });

    expect(run(hidden, { type: 'next' })).toBe(hidden);

    const answered = run(hidden, { type: 'chooseTranslation', answer: hiddenTranslation(hidden) });
    const next = run(answered, { type: 'next' });

    expect(canAdvance(answered)).toBe(true);
    expect(canAdvance(hidden)).toBe(false);
    expect(next).toMatchObject({ stage: 'definition', vanish: null, itemIndex: 0 });
  });

  it('finishes the session when it is the last stage', () => {
    const state = stateAt('vanish', { items: words, stages: ['introduction', 'vanish'] });

    const done = run(
      state,
      { type: 'hideWord' },
      { type: 'chooseTranslation', answer: hiddenTranslation(state) },
      { type: 'next' },
    );

    expect(done.finished).toBe(true);
  });

  it('restarts a half-done round from the memorizing phase when the session is restored', () => {
    const restored = createStudyState(
      studySession({
        items: words,
        stages: ['introduction', 'vanish', 'definition'],
        current_stage: 'vanish',
      }),
    );

    expect(restored.vanish).toMatchObject({ phase: 'memorize', chosen: null });
    expect(restored.vanish?.hiddenId).toBe(vanishState().vanish?.hiddenId);
  });

  it('leaves the vanish stage out when fewer than four words are left', () => {
    const state = createStudyState(
      studySession({
        items: studyWords(3),
        stages: ['introduction', 'vanish', 'definition'],
      }),
    );

    expect(state.stages).toEqual(['introduction', 'definition']);
  });
});

describe('assemble', () => {
  const stages: StudySession['stages'] = ['introduction', 'assemble', 'definition'];

  it('checks the assembled word like a typed answer with three attempts', () => {
    const start = stateAt('assemble', { stages });
    const word = start.words[0]?.text ?? '';

    const wrong = run(start, { type: 'submit', answer: 'zzz' });
    const right = run(start, { type: 'submit', answer: word.toUpperCase() });
    const spent = run(
      start,
      { type: 'submit', answer: 'x' },
      { type: 'submit', answer: 'y' },
      { type: 'submit', answer: 'z' },
    );

    expect(wrong).toMatchObject({ attempts: 1, answerStatus: 'answering' });
    expect(right.answerStatus).toBe('correct');
    expect(spent).toMatchObject({ attempts: 3, answerStatus: 'revealed' });
  });

  it('goes through every word before the next stage', () => {
    const start = stateAt('assemble', { stages });
    const last = start.words.reduce(
      (state, word) => run(state, { type: 'submit', answer: word.text }, { type: 'next' }),
      start,
    );

    expect(
      run(start, { type: 'submit', answer: start.words[0]?.text ?? '' }, { type: 'next' }),
    ).toMatchObject({
      stage: 'assemble',
      itemIndex: 1,
    });
    expect(last.stage).toBe('definition');
  });

  it('restores the spent attempts and shows the answer after three', () => {
    expect(stateAt('assemble', { stages }, { item_index: 1, attempts: 2 })).toMatchObject({
      stage: 'assemble',
      itemIndex: 1,
      attempts: 2,
      answerStatus: 'answering',
    });
    expect(stateAt('assemble', { stages }, { attempts: 3 }).answerStatus).toBe('revealed');
  });
});
