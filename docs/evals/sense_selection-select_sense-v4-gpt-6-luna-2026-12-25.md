# Eval: sense_selection (2026-12-25)

- Prompt version: `select_sense-v4`
- Model: `gpt-6-luna`
- Cases: 100
- Tokens: input 70100, output 3118
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.940 | 0.85 | OK |
| accuracy on answerable (84) | 0.929 | - | - |
| accuracy on no-fit cases (16) | 1.000 | - | - |
| accuracy on book cases (60) | 0.900 | - | - |
| AI errors | 0.000 | - | - |

## Failures (6)

- `book-point-1`: expected 2040, got 2041 (point: “And that,” said Mrs. Reynolds, pointing to another of the miniatures, “is my master—and very like him.)
- `book-fair-3`: expected 31754, got None (fair: “My lady fair, Why do you stare At poor old Mr. Joker?)
- `book-rest-3`: expected 50210, got 50206 (rest: Her mother impatiently met her at the door of her dressing-room, to ask why Lady Catherine would not come in again and rest herself.)
- `book-leave-2`: expected 13918, got 13921 (leave: The water-plug being left in solitude, its overflowings sullenly congealed, and turned to misanthropic ice.)
- `book-light-1`: expected 13976, got 13977 (light: But he put his hand upon the key he had relinquished, turned it sturdily, walked in, and lighted his candle.)
- `book-watch-3`: expected 30401, got 30402 (watch: She ate a hearty breakfast, and watched a wee Munchkin baby, who played with Toto and pulled his tail and crowed and laughed in a way that greatly amused Dorothy.)
