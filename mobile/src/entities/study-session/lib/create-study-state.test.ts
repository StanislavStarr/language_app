import { studyItem, studySession } from '@/shared/testing';

import { createStudyState } from './create-study-state';

describe('createStudyState', () => {
  it('starts a new session at the introduction of the first word', () => {
    const state = createStudyState(studySession());

    expect(state).toMatchObject({
      stage: 'introduction',
      itemIndex: 0,
      attempts: 0,
      matchedIds: [],
      answerStatus: 'answering',
      finished: false,
    });
    expect(state.stages).toEqual(['introduction', 'matching', 'sentence', 'definition']);
  });

  it('keeps the words in their order and the matching order of the server', () => {
    const session = studySession();
    const state = createStudyState({ ...session, items: [...session.items].reverse() });

    expect(state.words.map((word) => word.id)).toEqual(['w1', 'w2', 'w3']);
    expect(state.matchingOrder).toEqual(['w3', 'w1', 'w2']);
  });

  it('drops the sentence stage when no word has a sentence', () => {
    const items = [
      studyItem({ sentence: null }),
      studyItem({ id: 'w2', position: 1, sentence: null }),
    ];

    const state = createStudyState(studySession({ items }));

    expect(state.stages).toEqual(['introduction', 'matching', 'definition']);
  });

  it('finishes at once when the session is no longer active', () => {
    expect(createStudyState(studySession({ status: 'completed' })).finished).toBe(true);
    expect(createStudyState(studySession({ status: 'abandoned' })).finished).toBe(true);
  });

  it('finishes at once when nobody is left in the session', () => {
    expect(createStudyState(studySession({ items: [] })).finished).toBe(true);
  });

  it('resumes in the middle of the introduction', () => {
    const state = createStudyState(
      studySession({ stage_state: { item_index: 2, attempts: 0, matched_item_ids: [] } }),
    );

    expect(state).toMatchObject({ stage: 'introduction', itemIndex: 2 });
  });

  it('resumes matching with the pairs already found', () => {
    const state = createStudyState(
      studySession({
        current_stage: 'matching',
        stage_state: { item_index: 0, attempts: 0, matched_item_ids: ['w2'] },
      }),
    );

    expect(state).toMatchObject({ stage: 'matching', matchedIds: ['w2'] });
  });

  it('forgets matched pairs that are not in the session any more', () => {
    const state = createStudyState(
      studySession({
        current_stage: 'matching',
        stage_state: { item_index: 0, attempts: 0, matched_item_ids: ['w2', 'gone'] },
      }),
    );

    expect(state.matchedIds).toEqual(['w2']);
  });

  it('resumes the sentence stage at the saved word with the attempts already spent', () => {
    const items = [
      studyItem(),
      studyItem({
        id: 'w2',
        position: 1,
        text: 'river',
        sentence: { text: 'The _____.', answer: 'river' },
      }),
    ];

    const state = createStudyState(
      studySession({
        items,
        current_stage: 'sentence',
        stage_state: { item_index: 1, attempts: 2, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({
      stage: 'sentence',
      itemIndex: 1,
      attempts: 2,
      answerStatus: 'answering',
    });
  });

  it('shows the answer again when the attempts were already used up', () => {
    const state = createStudyState(
      studySession({
        current_stage: 'definition',
        stage_state: { item_index: 1, attempts: 3, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({ stage: 'definition', itemIndex: 1, attempts: 3 });
    expect(state.answerStatus).toBe('revealed');
  });

  it('skips a saved word without a sentence to the next word that has one', () => {
    const items = [
      studyItem({ sentence: null }),
      studyItem({ id: 'w2', position: 1, text: 'river' }),
    ];

    const state = createStudyState(
      studySession({
        items,
        current_stage: 'sentence',
        stage_state: { item_index: 0, attempts: 2, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({ stage: 'sentence', itemIndex: 1, attempts: 0 });
  });

  it('moves to the next stage when the saved stage has nothing left', () => {
    const items = [
      studyItem({ sentence: null }),
      studyItem({ id: 'w2', position: 1, sentence: null }),
    ];

    const state = createStudyState(
      studySession({
        items,
        current_stage: 'sentence',
        stage_state: { item_index: 1, attempts: 1, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({ stage: 'definition', itemIndex: 0, attempts: 0 });
  });

  it('starts the stage over when no word of it is left after the saved index', () => {
    const items = [studyItem(), studyItem({ id: 'w2', position: 1, sentence: null })];

    const state = createStudyState(
      studySession({
        items,
        current_stage: 'sentence',
        stage_state: { item_index: 1, attempts: 2, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({ stage: 'sentence', itemIndex: 0, attempts: 0 });
  });

  it('caps absurd saved attempts at the limit', () => {
    const state = createStudyState(
      studySession({
        current_stage: 'definition',
        stage_state: { item_index: 0, attempts: 99, matched_item_ids: [] },
      }),
    );

    expect(state.attempts).toBe(3);
  });

  it('follows the order of the stages chosen for the session', () => {
    const state = createStudyState(
      studySession({ stages: ['introduction', 'definition', 'matching', 'sentence'] }),
    );

    expect(state.stages).toEqual(['introduction', 'definition', 'matching', 'sentence']);
  });

  it('resumes a session with its own order and does not skip a stage that comes later', () => {
    const state = createStudyState(
      studySession({
        stages: ['introduction', 'definition', 'matching', 'sentence'],
        current_stage: 'definition',
        stage_state: { item_index: 1, attempts: 0, matched_item_ids: [] },
      }),
    );

    expect(state).toMatchObject({ stage: 'definition', itemIndex: 1 });
    expect(state.stages).toEqual(['introduction', 'definition', 'matching', 'sentence']);
  });

  it('moves on to the next stage of the session when the saved one has no words', () => {
    const state = createStudyState(
      studySession({
        items: [studyItem({ sentence: null })],
        stages: ['introduction', 'sentence', 'matching', 'definition'],
        current_stage: 'sentence',
      }),
    );

    expect(state.stage).toBe('matching');
  });
});
