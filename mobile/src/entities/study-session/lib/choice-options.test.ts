import { studyItem } from '@/shared/testing';

import { choiceOptions } from './choice-options';

const WORDS = [
  studyItem({ id: 'a', text: 'bank', sentence: { text: 'The ___.', answer: 'bank' } }),
  studyItem({ id: 'b', text: 'river', sentence: { text: 'The ___.', answer: 'river' } }),
  studyItem({ id: 'c', text: 'tree', sentence: { text: 'The ___.', answer: 'trees' } }),
  studyItem({ id: 'd', text: 'house', sentence: null }),
];

describe('choiceOptions', () => {
  it('offers the right word among two others from the session', () => {
    const options = choiceOptions(WORDS, WORDS[0] ?? studyItem(), 'bank');

    expect(options).toHaveLength(3);
    expect(options).toContain('bank');
    expect(new Set(options).size).toBe(3);
  });

  it('keeps the same order for the same word', () => {
    const word = WORDS[1] ?? studyItem();

    expect(choiceOptions(WORDS, word, 'river')).toEqual(choiceOptions(WORDS, word, 'river'));
  });

  it('uses fewer options when the session has too few words', () => {
    const two = WORDS.slice(0, 2);

    expect(choiceOptions(two, two[0] ?? studyItem(), 'bank').sort()).toEqual(['bank', 'river']);
  });

  it('never repeats the right answer among the wrong ones', () => {
    const same = [
      studyItem({ id: 'a', text: 'bank', sentence: { text: '___', answer: 'bank' } }),
      studyItem({ id: 'b', text: 'Bank', sentence: { text: '___', answer: 'Bank' } }),
      studyItem({ id: 'c', text: 'river', sentence: { text: '___', answer: 'river' } }),
    ];

    expect(choiceOptions(same, same[0] ?? studyItem(), 'bank').sort()).toEqual(['bank', 'river']);
  });
});
