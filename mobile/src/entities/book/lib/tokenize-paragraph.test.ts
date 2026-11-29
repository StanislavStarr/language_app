import { TOKEN_PATTERN, tokenizeParagraph } from './tokenize-paragraph';

function words(text: string): string[] {
  return tokenizeParagraph(text)
    .filter((token) => token.kind === 'word')
    .map((token) => token.text);
}

function kinds(text: string): string[] {
  return tokenizeParagraph(text).map((token) => `${token.kind}:${token.text}`);
}

describe('tokenizeParagraph', () => {
  it('splits a simple sentence into words, spaces and punctuation', () => {
    expect(kinds('Hello, world!')).toEqual([
      'word:Hello',
      'punct:,',
      'space: ',
      'word:world',
      'punct:!',
    ]);
  });

  it('keeps contractions with a straight apostrophe in one word', () => {
    expect(words("I don't know")).toEqual(['I', "don't", 'know']);
  });

  it('keeps contractions with a typographic apostrophe in one word', () => {
    expect(words('She said it’s fine')).toEqual(['She', 'said', 'it’s', 'fine']);
  });

  it('keeps possessives in one word', () => {
    expect(words("Alice's cat")).toEqual(["Alice's", 'cat']);
  });

  it('keeps hyphenated compounds in one word', () => {
    expect(words('a well-known author')).toEqual(['a', 'well-known', 'author']);
  });

  it('keeps a non-breaking hyphen inside a word', () => {
    expect(words('mother‑in‑law')).toEqual(['mother‑in‑law']);
  });

  it('treats an em dash as punctuation between words', () => {
    expect(kinds('wait—what')).toEqual(['word:wait', 'punct:—', 'word:what']);
  });

  it('treats a double hyphen as punctuation', () => {
    expect(words('yes--no')).toEqual(['yes', 'no']);
  });

  it('does not glue a quote to the word it surrounds', () => {
    expect(kinds('“Yes,” he said')).toEqual([
      'punct:“',
      'word:Yes',
      'punct:,',
      'punct:”',
      'space: ',
      'word:he',
      'space: ',
      'word:said',
    ]);
  });

  it('does not take a trailing apostrophe into the word', () => {
    expect(kinds("the dogs' bones")).toContain("punct:'");
    expect(words("the dogs' bones")).toEqual(['the', 'dogs', 'bones']);
  });

  it('does not take a leading apostrophe into the word', () => {
    expect(words("'tis the season")).toEqual(['tis', 'the', 'season']);
  });

  it('splits an ellipsis into punctuation marks', () => {
    expect(kinds('Well...')).toEqual(['word:Well', 'punct:.', 'punct:.', 'punct:.']);
    expect(kinds('Well…')).toEqual(['word:Well', 'punct:…']);
  });

  it('recognises numbers, decimals and thousands separators', () => {
    expect(kinds('3.14 and 1,000')).toEqual([
      'number:3.14',
      'space: ',
      'word:and',
      'space: ',
      'number:1,000',
    ]);
  });

  it('keeps an ordinal or a decade as one number', () => {
    expect(kinds('the 3rd of 1990s')).toEqual([
      'word:the',
      'space: ',
      'number:3rd',
      'space: ',
      'word:of',
      'space: ',
      'number:1990s',
    ]);
  });

  it('does not take a sentence-ending period into a number', () => {
    expect(kinds('in 1999.')).toEqual(['word:in', 'space: ', 'number:1999', 'punct:.']);
  });

  it('keeps accented letters inside a word', () => {
    expect(words('café naïve')).toEqual(['café', 'naïve']);
  });

  it('collapses runs of whitespace into one space token', () => {
    expect(kinds('a  \n b')).toEqual(['word:a', 'space:  \n ', 'word:b']);
  });

  it('returns nothing for an empty paragraph', () => {
    expect(tokenizeParagraph('')).toEqual([]);
  });

  it('covers the whole text without gaps', () => {
    const text = 'He said: “Don’t go—it’s 3.5 miles…” (well-known)';
    const tokens = tokenizeParagraph(text);

    expect(tokens.map((token) => token.text).join('')).toBe(text);
    tokens.slice(1).forEach((token, index) => {
      expect(token.charStart).toBe(tokens[index]?.charEnd);
    });
  });

  it('reports offsets that slice the original text back', () => {
    const text = "It's a well-known fact.";
    const codePoints = Array.from(text);

    tokenizeParagraph(text).forEach((token) => {
      expect(codePoints.slice(token.charStart, token.charEnd).join('')).toBe(token.text);
    });
  });

  it('counts offsets in code points like the backend, not in UTF-16 units', () => {
    const [smile, space, word] = tokenizeParagraph('😀 end');

    expect(smile).toMatchObject({ kind: 'punct', charStart: 0, charEnd: 1 });
    expect(space).toMatchObject({ charStart: 1, charEnd: 2 });
    expect(word).toMatchObject({ text: 'end', charStart: 2, charEnd: 5 });
  });

  it('does not rely on named capture groups, which the phone JavaScript engine may not support', () => {
    expect(TOKEN_PATTERN.source).not.toContain('(?<');
  });
});
