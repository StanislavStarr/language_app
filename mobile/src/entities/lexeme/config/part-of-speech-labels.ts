import type { PartOfSpeech } from '../model/types';

export const PART_OF_SPEECH_LABEL: Record<PartOfSpeech, string> = {
  noun: 'сущ.',
  verb: 'глагол',
  adj: 'прил.',
  adv: 'нареч.',
  pron: 'местоим.',
  prep: 'предлог',
  conj: 'союз',
  det: 'опред.',
  intj: 'межд.',
  num: 'числит.',
  particle: 'частица',
  phrase: 'фраза',
  other: 'другое',
};
