import type { components } from '@/shared/api';

export type Meaning = components['schemas']['MeaningResponse'];
export type MeaningsPage = components['schemas']['MeaningsPage'];
export type LexemeSummary = {
  id: number;
  text: string;
  ipa: string | null;
  audioUrl: string | null;
};
export type PartOfSpeech = components['schemas']['PartOfSpeech'];
