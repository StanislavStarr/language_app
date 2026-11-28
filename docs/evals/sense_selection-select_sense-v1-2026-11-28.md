# Eval: sense_selection (2026-11-28)

- Prompt version: `select_sense-v1`
- Model: `gpt-4o-mini`
- Cases: 100
- Tokens: input 37040, output 2135
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.800 | 0.85 | BELOW TARGET |
| accuracy on answerable (84) | 0.893 | - | - |
| accuracy on no-fit cases (16) | 0.312 | - | - |
| accuracy on book cases (60) | 0.817 | - | - |
| AI errors | 0.080 | - | - |

## Failures (20)

- `bank-verb`: expected 3, got 1 (bank: He banks with the same company his father used.)
- `bank-none`: AI error AIInvalidOutputError
- `bat-none`: AI error AIInvalidOutputError
- `match-none`: AI error AIInvalidOutputError
- `spring-none`: AI error AIInvalidOutputError
- `row-none`: AI error AIInvalidOutputError
- `spring-none-idiom`: AI error AIInvalidOutputError
- `bat-none-idiom`: AI error AIInvalidOutputError
- `fair-none`: AI error AIInvalidOutputError
- `book-play-2`: expected None, got 19677 (play: To sit, staring at those fixed glazed eyes, in silence for a moment, would play, Scrooge felt, the very deuce with him.)
- `book-case-1`: expected 6779, got 6780 (case: “I am sorry you think so; but if that be the case, there can at least be no want of subject.)
- `book-order-3`: expected None, got 23814 (order: I entreat you not to suppose that I moved this way in order to beg for a partner.”)
- `book-order-4`: expected 23824, got 23818 (order: here,” thought Alice, as she went slowly after it: “I never was so ordered about in all my life, never!”)
- `book-fair-3`: expected 31754, got 31763 (fair: “My lady fair, Why do you stare At poor old Mr. Joker?)
- `book-rest-3`: expected 50210, got 50206 (rest: Her mother impatiently met her at the door of her dressing-room, to ask why Lady Catherine would not come in again and rest herself.)
- `book-leave-2`: expected 13918, got 13921 (leave: The water-plug being left in solitude, its overflowings sullenly congealed, and turned to misanthropic ice.)
- `book-pass-1`: expected None, got 21030 (pass: In pompous nothings on his side, and civil assents on that of his cousins, their time passed till they entered Meryton.)
- `book-light-1`: expected 13976, got 13977 (light: But he put his hand upon the key he had relinquished, turned it sturdily, walked in, and lighted his candle.)
- `book-rest-6`: expected 50210, got 50206 (rest: So they sat down upon the bank and gazed wistfully at the Scarecrow until a Stork flew by, who, upon seeing them, stopped to rest at the water’s edge.)
- `book-order-5`: expected 23824, got 23818 (order: Oz ordered the balloon carried out in front of the Palace, and the people gazed upon it with much curiosity.)
