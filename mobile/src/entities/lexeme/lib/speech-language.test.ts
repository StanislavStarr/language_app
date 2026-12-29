import { speechLanguage } from './speech-language';

describe('speechLanguage', () => {
  it('asks Android for plain English: it rejects a language with a region and falls back to the phone language', () => {
    expect(speechLanguage('android')).toBe('en');
  });

  it('asks iOS for American English', () => {
    expect(speechLanguage('ios')).toBe('en-US');
  });
});
