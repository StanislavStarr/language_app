# Eval: sense_selection (2026-11-28)

> Исторический отчёт: промежуточный прогон на наборе до чистки эталонов (два прогона: 0.850 и 0.860); примеры в промпте v3 совпадали с кейсами набора («утечка»), поэтому версия заменена на v4.

- Prompt version: `select_sense-v3`
- Model: `gpt-4o-mini`
- Cases: 100
- Tokens: input 73805, output 2280
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.860 | 0.85 | OK |
| accuracy on answerable (82) | 0.878 | - | - |
| accuracy on no-fit cases (18) | 0.778 | - | - |
| AI errors | 0.010 | - | - |

## Failures (14)

- `bat-club`: AI error AIInvalidOutputError
- `book-turn-1`: expected 30367, got 30366 (turn: He turned it gently, and sidled his face in, round the door.)
- `book-stand-2`: expected None, got 4310 (stand: Balls will be absolutely prohibited, unless you stand up with one of your sisters.)
- `book-stand-4`: expected 4309, got 4311 (stand: There was the Scarecrow, still standing patiently in his corner, waiting for her.)
- `book-play-1`: expected None, got 19670 (play: “You are a very strange creature by way of a friend!—always wanting me to play and sing before anybody and everybody!)
- `book-play-2`: expected 19672, got 19677 (play: Mr. Wickham did not play at whist, and with ready delight was he received at the other table between Elizabeth and Lydia.)
- `book-play-4`: expected 19671, got 19670 (play: Miss Bingley did the same; and Mrs. Hurst, principally occupied in playing with her bracelets and rings, joined now and then in her brother’s conversation with Miss Be
- `book-play-5`: expected None, got 19677 (play: To sit, staring at those fixed glazed eyes, in silence for a moment, would play, Scrooge felt, the very deuce with him.)
- `book-case-1`: expected 6779, got 6780 (case: “I am sorry you think so; but if that be the case, there can at least be no want of subject.)
- `book-fair-3`: expected 31754, got 31763 (fair: “My lady fair, Why do you stare At poor old Mr. Joker?)
- `book-watch-1`: expected 30402, got 30401 (watch: Miss Bingley’s attention was quite as much engaged in watching Mr. Darcy’s progress through his book, as in reading her own; and she was perpetually either making som
- `book-pass-1`: expected None, got 21031 (pass: In pompous nothings on his side, and civil assents on that of his cousins, their time passed till they entered Meryton.)
- `book-light-1`: expected 13976, got 13977 (light: But he put his hand upon the key he had relinquished, turned it sturdily, walked in, and lighted his candle.)
- `book-fall-2`: expected 6359, got 6369 (fall: “I am terribly afraid of falling, myself,” said the Cowardly Lion, “but I suppose there is nothing to do but try it.)
