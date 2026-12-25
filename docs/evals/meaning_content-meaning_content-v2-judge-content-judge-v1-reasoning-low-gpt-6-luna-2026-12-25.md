# Eval: meaning_content (2026-12-25)

- Prompt version: `meaning_content-v2 (judge content-judge-v1)`
- Model: `gpt-6-luna`
- Variant: `reasoning low`
- Judge model: `gpt-6.2-sol`
- Cases: 60
- Tokens: input 44354, output 11505
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (rules and judge) | 0.733 | 0.90 | BELOW TARGET |
| rules pass rate | 1.000 | - | - |
| judge pass rate among checked (60) | 0.733 | - | - |
| AI and judge errors (not rule violations) | 0.000 | - | - |

## Failures (16)

- `bank-river/A2`: judge: The definition is accurate and the example is natural, but “slopes down” may be too difficult for A2 learners.
- `bat-animal/A2`: judge: The definition is accurate and the example sounds natural, but “mammal” may be unfamiliar to A2 learners.
- `light-lamp/A2`: judge: The definition is clear and suitable for A2, and the example uses the correct meaning, but “Sunlight filled the room with light” sounds repetitive.
- `match-game/A2`: judge: The definition and example both express the intended meaning, and the example sounds natural, but “contest” is above the A2 level.
- `row-boat/A2`: judge: The example is natural and uses “row” correctly, but “long sticks” is too broad because it could also describe poles used to push a boat.
- `watch-clock/B2`: judge: The definition is accurate and the example is natural, but “timepiece” is less accessible to B2 learners than “clock.”
- `play-games/B2`: judge: The definition is clear and the example uses the intended meaning, but “after work” sounds odd because it suggests the children have just finished work.
- `fair-just/B2`: judge: The definition is clear at B2, but “without giving special help” is narrower than “without favor”; the example naturally shows the judge treating both sides impartially.
- `drive-vehicle/A2`: judge: The definition and example both express the intended meaning, and the example sounds natural, but words like “control” and “vehicle” may be too difficult for A2 learners.
- `break-pieces/B2`: judge: The generated definition describes causing something to come apart, while the dictionary meaning also covers something coming apart on its own, as the glass does in the natural example.
- `key-important/A2`: judge: The definition uses simple language but adds a comparison that “very important” does not require; the example is natural and uses the intended meaning.
- `plant-put/A2`: judge: The definition uses simple language, but “a young growing thing” is broader than “a young plant”; the example is natural and shows the intended meaning.
- `plant-put/B2`: judge: The definition is easy to understand and the example is natural and correct, but “a young growing thing” is broader than “a young plant.”
- `left-side/A2`: judge: The definition names the side itself rather than describing something on that side, but the example uses the adjective correctly and naturally.
- `mean-intend/A2`: judge: The definition uses simple language, but “plan” suggests thinking ahead, while “mean” can express what someone intended to say without any prior planning.
- `mean-intend/B2`: judge: The definition and example suit B2, but “plan” suggests advance planning, while “mean” in this sense only requires an intention to say or show something.
