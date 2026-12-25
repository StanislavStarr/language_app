# Eval: sense_selection (2026-12-25)

- Prompt version: `select_sense-v4`
- Model: `gpt-6.1-terra`
- Cases: 100
- Tokens: input 70100, output 3092
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| accuracy | 0.900 | 0.85 | OK |
| accuracy on answerable (84) | 0.881 | - | - |
| accuracy on no-fit cases (16) | 1.000 | - | - |
| accuracy on book cases (60) | 0.867 | - | - |
| AI errors | 0.000 | - | - |

## Failures (10)

- `bank-verb`: expected 3, got None (bank: He banks with the same company his father used.)
- `light-lamp`: expected 1, got None (light: Please turn off the light before you leave.)
- `book-stand-1`: expected 4314, got 4309 (stand: Still the Ghost pointed downward to the grave by which it stood.)
- `book-point-1`: expected 2040, got 2041 (point: “And that,” said Mrs. Reynolds, pointing to another of the miniatures, “is my master—and very like him.)
- `book-order-4`: expected 23824, got None (order: here,” thought Alice, as she went slowly after it: “I never was so ordered about in all my life, never!”)
- `book-mind-2`: expected 6495, got None (mind: I’d give him a piece of my mind to feast upon, and I hope he’d have a good appetite for it.”)
- `book-close-1`: expected 4500, got None (close: He looked anxiously over his shoulder as he spoke, and then raised himself upon tiptoe, put his mouth close to her ear, and whispered “She’s under sentence of execution
- `book-close-3`: expected 4500, got None (close: She came close to Dorothy and kissed her gently on the forehead.)
- `book-leave-2`: expected 13918, got 13921 (leave: The water-plug being left in solitude, its overflowings sullenly congealed, and turned to misanthropic ice.)
- `book-close-4`: expected 4500, got None (close: And on the gentlemen’s approaching, one of the girls moved closer to her than ever, and said, in a whisper,—)
