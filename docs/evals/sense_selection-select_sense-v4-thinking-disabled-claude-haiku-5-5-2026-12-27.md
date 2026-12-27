# Eval: sense_selection (2026-12-27)

- Prompt version: `select_sense-v4`
- Model: `claude-haiku-5-5`
- Variant: `thinking disabled`
- Cases: 100
- Tokens: input 125492, output 3718
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.930 | 0.85 | OK |
| accuracy on answerable (84) | 0.940 | - | - |
| accuracy on no-fit cases (16) | 0.875 | - | - |
| accuracy on book cases (60) | 0.900 | - | - |
| AI errors | 0.010 | - | - |

## Failures (7)

- `spring-jump`: expected 4, got None (spring: The cat sprang onto the kitchen table.)
- `book-play-2`: expected None, got 19677 (play: To sit, staring at those fixed glazed eyes, in silence for a moment, would play, Scrooge felt, the very deuce with him.)
- `book-order-1`: AI error AIInvalidOutputError
- `book-mind-2`: expected 6495, got None (mind: I’d give him a piece of my mind to feast upon, and I hope he’d have a good appetite for it.”)
- `book-leave-2`: expected 13918, got 13922 (leave: The water-plug being left in solitude, its overflowings sullenly congealed, and turned to misanthropic ice.)
- `book-pass-1`: expected None, got 21031 (pass: In pompous nothings on his side, and civil assents on that of his cousins, their time passed till they entered Meryton.)
- `book-light-1`: expected 13976, got 13977 (light: But he put his hand upon the key he had relinquished, turned it sturdily, walked in, and lighted his candle.)
