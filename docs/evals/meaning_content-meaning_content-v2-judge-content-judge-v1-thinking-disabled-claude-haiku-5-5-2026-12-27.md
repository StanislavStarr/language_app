# Eval: meaning_content (2026-12-27)

- Prompt version: `meaning_content-v2 (judge content-judge-v1)`
- Model: `claude-haiku-5-5`
- Variant: `thinking disabled`
- Judge model: `gpt-6.2-sol`
- Cases: 60
- Tokens: input 60952, output 7785
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (rules and judge) | 0.650 | 0.90 | BELOW TARGET |
| rules pass rate | 0.933 | - | - |
| judge pass rate among checked (56) | 0.696 | - | - |
| AI and judge errors (not rule violations) | 0.000 | - | - |

## Failures (21)

- `bank-river/B2`: judge: The definition is suitable for B2 but implies that a bank must slope, and the example uses the intended meaning but should say the boats ‘float past us’ or ‘float down the river’ rather than ‘f
- `bat-animal/B2`: judge: The definition is clear at B2 and the example is natural, but the definition is too narrow because not all bats use sound to navigate.
- `light-weight/B2`: judge: The definition is clear and suitable for B2, and “light” means “not heavy,” but “hold on her shoulder” sounds awkward here; “carry over her shoulder” is more natural.
- `match-game/A2`: judge: The definition and example both convey the intended meaning, and the example sounds natural, but “contest” is above A2 and can be dropped because “game” is enough here.
- `spring-season/A2`: rules: AIInvalidOutputError
- `fair-just/A2`: judge: The definition is simple, but “no one getting special help” is too strict: people can get the help they need without anyone being unfairly favored.
- `cold-temp/A2`: judge: The definition is suitable for A2, but “very low” makes the meaning too strong; the example uses “cold” naturally and correctly.
- `kind-gentle/A2`: rules: AIInvalidOutputError
- `drive-vehicle/A2`: judge: The definition and example use the intended meaning, and the example sounds natural, but “control” and “vehicle” may be too advanced for A2 learners.
- `break-pieces/A2`: judge: The definition matches the intended meaning and the example is natural, but “split” and “by force” may be too difficult for A2 learners.
- `key-important/A2`: judge: Adding “and needed” makes the definition too narrow, because something can be very important without being necessary.
- `key-important/B2`: judge: The definition adds a requirement of necessity that “very important” does not imply, and the natural example uses “key” as a noun rather than an adjective.
- `plant-put/A2`: rules: AIInvalidOutputError
- `plant-put/B2`: rules: AIInvalidOutputError
- `date-day/B2`: judge: The definition is clear and suitable for B2, and the example uses the intended meaning, but “this year” sounds odd because a birthday normally falls on the same date every year.
- `date-romantic/A2`: judge: The definition and example both convey the intended meaning, but the phrase “in a romantic way” may be difficult for A2 learners.
- `date-romantic/B2`: judge: The definition is clear at B2 and the example is natural, but the definition implies that a romantic relationship already exists, whereas dating can begin before one is established.
- `left-side/A2`: judge: The definition is clear and the sentence sounds natural, but the example describes the left side of a street rather than the left side of the body.
- `mean-intend/A2`: judge: The definition and both sentences are suitable for A2, but only the first sentence uses the target meaning; in the second, 'mean' means 'intend to do something.'
- `mean-intend/B2`: judge: The definition is accurate and suitable for B2, but “she seemed to mean that everything was fine” sounds awkward when her only cue is a smile.
- `train-railway/A2`: judge: The definition captures the railway meaning and the example is natural at A2, but specialized words like “rails” and the passive phrase “is pulled by an engine” make the definition harder for A
