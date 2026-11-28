# Eval: sense_selection (2026-11-28)

> Исторический отчёт: промежуточный прогон на наборе до чистки эталонов (accuracy 0.84); не сравним с v1/v4 из-за другого набора.

- Prompt version: `select_sense-v2`
- Model: `gpt-4o-mini`
- Cases: 100
- Tokens: input 58500, output 2300
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.840 | 0.85 | BELOW TARGET |
| accuracy on answerable (82) | 0.854 | - | - |
| accuracy on no-fit cases (18) | 0.778 | - | - |
| AI errors | 0.000 | - | - |

## Failures (16)

- `bank-verb`: expected 3, got 1 (bank: He banks with the same company his father used.)
- `book-stand-2`: expected None, got 4310 (stand: Balls will be absolutely prohibited, unless you stand up with one of your sisters.)
- `book-stand-4`: expected 4309, got 4311 (stand: There was the Scarecrow, still standing patiently in his corner, waiting for her.)
- `book-play-1`: expected None, got 19670 (play: “You are a very strange creature by way of a friend!—always wanting me to play and sing before anybody and everybody!)
- `book-play-2`: expected 19672, got 19670 (play: Mr. Wickham did not play at whist, and with ready delight was he received at the other table between Elizabeth and Lydia.)
- `book-play-4`: expected 19671, got 19670 (play: Miss Bingley did the same; and Mrs. Hurst, principally occupied in playing with her bracelets and rings, joined now and then in her brother’s conversation with Miss Be
- `book-play-5`: expected None, got 19677 (play: To sit, staring at those fixed glazed eyes, in silence for a moment, would play, Scrooge felt, the very deuce with him.)
- `book-case-1`: expected 6779, got 6780 (case: “I am sorry you think so; but if that be the case, there can at least be no want of subject.)
- `book-order-4`: expected 23824, got 23818 (order: here,” thought Alice, as she went slowly after it: “I never was so ordered about in all my life, never!”)
- `book-fair-3`: expected 31754, got 31763 (fair: “My lady fair, Why do you stare At poor old Mr. Joker?)
- `book-watch-1`: expected 30402, got 30401 (watch: Miss Bingley’s attention was quite as much engaged in watching Mr. Darcy’s progress through his book, as in reading her own; and she was perpetually either making som
- `book-watch-4`: expected 30402, got 30401 (watch: Mr. Darcy was writing, and Miss Bingley, seated near him, was watching the progress of his letter, and repeatedly calling off his attention by messages to his sister.
- `book-rest-3`: expected 50210, got 50206 (rest: Her mother impatiently met her at the door of her dressing-room, to ask why Lady Catherine would not come in again and rest herself.)
- `book-leave-2`: expected 13918, got 13921 (leave: The water-plug being left in solitude, its overflowings sullenly congealed, and turned to misanthropic ice.)
- `book-pass-1`: expected None, got 21031 (pass: In pompous nothings on his side, and civil assents on that of his cousins, their time passed till they entered Meryton.)
- `book-light-1`: expected 13976, got 13977 (light: But he put his hand upon the key he had relinquished, turned it sturdily, walked in, and lighted his candle.)
