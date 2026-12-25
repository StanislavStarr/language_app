# Eval: meaning_content (2026-12-25)

- Prompt version: `meaning_content-v2 (judge content-judge-v1)`
- Model: `gpt-6-luna`
- Judge model: `gpt-6.2-sol`
- Cases: 60
- Tokens: input 42965, output 7185
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (rules and judge) | 0.750 | 0.90 | BELOW TARGET |
| rules pass rate | 0.967 | - | - |
| judge pass rate among checked (58) | 0.776 | - | - |
| AI and judge errors (not rule violations) | 0.000 | - | - |

## Failures (15)

- `light-lamp/A2`: judge: The definition is clear and suitable for A2, but in the natural phrase “turned on the light,” “light” refers to a lamp or fixture rather than the radiation it produces.
- `light-lamp/B2`: judge: The definition is accurate and suitable for B2, but the natural phrase “turned on the light” refers to a lamp or fixture rather than the energy it produces.
- `match-game/A2`: judge: The definition and example use the intended meaning, and the example is natural, but “contest” is above A2 level.
- `row-boat/A2`: judge: The definition and example both use the intended meaning, and the example sounds natural, but “oars” may be unfamiliar to A2 learners and is not explained.
- `watch-clock/B2`: judge: The definition is accurate and the example is natural, but “timepiece” is less familiar to B2 learners than the simpler word “clock.”
- `play-games/A2`: judge: The definition is simple enough for A2, but “with other people” wrongly excludes playing alone, and “do games” is not idiomatic.
- `table-furniture/A2`: judge: The definition and example use the correct meaning, and the example sounds natural, but “surface” is harder than necessary for A2 learners; “flat top” is simpler.
- `break-pieces/A2`: judge: The definition and example convey the intended meaning, and the example sounds natural, but ‘come apart’ and ‘by using force’ may be difficult for A2 learners.
- `key-important/A2`: judge: The definition is simple, but “or needed” makes it broader than “very important”; the example uses “key” naturally in the intended sense.
- `key-important/B2`: judge: The definition is suitable for B2, but “necessary for success” is stronger and narrower than “very important”; the example uses the intended meaning naturally.
- `plant-put/A2`: rules: AIInvalidOutputError
- `plant-put/B2`: rules: AIInvalidOutputError
- `date-day/A2`: judge: The definition and example use the correct calendar meaning, but “certain” in the sense of “specific” may be difficult for A2 learners.
- `date-romantic/A2`: judge: Dating is romantic but does not require love; “regularly” is above A2, and the example, though idiomatic and correct, uses the present perfect continuous, which is also above A2.
- `mean-intend/A2`: judge: The definition is easy to read, but “want to say” can describe a wish rather than what someone intends to communicate, which the example illustrates correctly.
