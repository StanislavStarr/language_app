# Eval: sense_selection (2026-11-28)

- Prompt version: `select_sense-v4`
- Model: `gpt-4o-mini`
- Cases: 100
- Tokens: input 70300, output 2311
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.890 | 0.85 | OK |
| accuracy on answerable (84) | 0.893 | - | - |
| accuracy on no-fit cases (16) | 0.875 | - | - |
| accuracy on book cases (60) | 0.833 | - | - |
| AI errors | 0.000 | - | - |

## Failures (11)

- `bank-verb`: expected 3, got 1 (bank: He banks with the same company his father used.)
- `book-stand-3`: expected 4309, got 4311 (stand: There was the Scarecrow, still standing patiently in his corner, waiting for her.)
- `book-play-2`: expected None, got 19677 (play: To sit, staring at those fixed glazed eyes, in silence for a moment, would play, Scrooge felt, the very deuce with him.)
- `book-case-1`: expected 6779, got 6780 (case: “I am sorry you think so; but if that be the case, there can at least be no want of subject.)
- `book-order-4`: expected 23824, got 23818 (order: here,” thought Alice, as she went slowly after it: “I never was so ordered about in all my life, never!”)
- `book-fair-3`: expected 31754, got 31763 (fair: “My lady fair, Why do you stare At poor old Mr. Joker?)
- `book-rest-3`: expected 50210, got 50206 (rest: Her mother impatiently met her at the door of her dressing-room, to ask why Lady Catherine would not come in again and rest herself.)
- `book-leave-2`: expected 13918, got 13921 (leave: The water-plug being left in solitude, its overflowings sullenly congealed, and turned to misanthropic ice.)
- `book-pass-1`: expected None, got 21031 (pass: In pompous nothings on his side, and civil assents on that of his cousins, their time passed till they entered Meryton.)
- `book-light-1`: expected 13976, got 13975 (light: But he put his hand upon the key he had relinquished, turned it sturdily, walked in, and lighted his candle.)
- `book-close-4`: expected 4500, got 4488 (close: And on the gentlemen’s approaching, one of the girls moved closer to her than ever, and said, in a whisper,—)
