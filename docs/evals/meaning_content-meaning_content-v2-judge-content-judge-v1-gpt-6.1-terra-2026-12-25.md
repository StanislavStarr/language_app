# Eval: meaning_content (2026-12-25)

- Prompt version: `meaning_content-v2 (judge content-judge-v1)`
- Model: `gpt-6.1-terra`
- Judge model: `gpt-6.2-sol`
- Cases: 60
- Tokens: input 44419, output 7272
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (rules and judge) | 0.850 | 0.90 | BELOW TARGET |
| rules pass rate | 1.000 | - | - |
| judge pass rate among checked (60) | 0.850 | - | - |
| AI and judge errors (not rule violations) | 0.000 | - | - |

## Failures (9)

- `bat-animal/A2`: judge: The definition and the natural example both refer to the animal, but “fur” and “active” may be unfamiliar to A2 learners.
- `light-lamp/B2`: judge: The definition and example both use the intended meaning, and the example is natural, but “electromagnetic radiation” is too technical for a general B2 definition.
- `match-game/A2`: judge: The definition gives the correct meaning and the example is natural, but “contest” is above A2 level.
- `break-pieces/A2`: judge: The definition and example both convey the intended physical meaning, but phrases like “come apart” and “by force” may be difficult for A2 learners.
- `plant-put/A2`: judge: The definition uses simple language, but “a small living thing that grows” is broader than “a young plant”; the example is natural and uses the intended meaning.
- `plant-put/B2`: judge: The definition is clear at B2 and the example is natural and correct, but “young growing thing” is broader than “young plant.”
- `date-romantic/A2`: judge: The definition uses simple language but could also describe friends going out together, while the example naturally uses “dating” in the romantic sense.
- `left-side/B2`: judge: The definition matches the intended meaning and suits B2, but facing north puts your left hand on your west side without necessarily making it point west.
- `mean-intend/A2`: judge: The definition uses simple language, but “want to say” can describe a wish rather than what a speaker intends to communicate, as the example shows.
