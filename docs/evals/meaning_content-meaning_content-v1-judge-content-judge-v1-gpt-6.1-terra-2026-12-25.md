# Eval: meaning_content (2026-12-25)

- Prompt version: `meaning_content-v1 (judge content-judge-v1)`
- Model: `gpt-6.1-terra`
- Judge model: `gpt-6.2-sol`
- Cases: 60
- Tokens: input 39002, output 7240
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (rules and judge) | 0.833 | 0.90 | BELOW TARGET |
| rules pass rate | 1.000 | - | - |
| judge pass rate among checked (60) | 0.833 | - | - |
| AI and judge errors (not rule violations) | 0.000 | - | - |

## Failures (10)

- `bat-animal/B2`: judge: The definition is clear at B2 but leaves out that a bat is a mammal, so it could also describe some birds; the example is natural and uses the intended meaning.
- `light-weight/B2`: judge: The definition is too narrow: something light need not weigh very little or be easy to carry, but the example uses the intended meaning naturally.
- `match-game/B2`: judge: The definition is clear at B2 but narrows the meaning to sports, while the football example is natural and uses the intended meaning.
- `row-boat/A2`: judge: The definition is clear and the example is natural, but rowing does not require exactly two oars.
- `fair-just/B2`: judge: The definition is clear at B2, but 'without giving special help to anyone' is narrower than 'without favor'; the example is natural and shows equal treatment.
- `plant-living/A2`: judge: The definition is clear and suitable for A2, and the example uses the right meaning, but “She waters the plant every morning” is more natural.
- `date-day/A2`: judge: The definition and example use the correct meaning, but the definition could be simpler for A2 learners: “a day in a month or year, such as May 12.”
- `mean-intend/A2`: judge: The definition uses simple language, but “want” expresses a wish rather than an intention; the example uses the intended meaning naturally.
- `train-railway/A2`: judge: The definition and example use the intended meaning, and the example is natural, but phrases such as “connected vehicles” and “railway tracks” may be too difficult for A2 learners.
- `train-railway/B2`: judge: The definition is clear at B2 but omits that an engine pulls the cars; the example uses the intended railway meaning naturally.
