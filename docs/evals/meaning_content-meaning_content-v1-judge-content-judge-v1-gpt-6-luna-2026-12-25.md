# Eval: meaning_content (2026-12-25)

- Prompt version: `meaning_content-v1 (judge content-judge-v1)`
- Model: `gpt-6-luna`
- Judge model: `gpt-6.2-sol`
- Cases: 60
- Tokens: input 39169, output 7637
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (rules and judge) | 0.717 | 0.90 | BELOW TARGET |
| rules pass rate | 1.000 | - | - |
| judge pass rate among checked (60) | 0.717 | - | - |
| AI and judge errors (not rule violations) | 0.000 | - | - |

## Failures (17)

- `bat-club/A2`: judge: The wording is accessible and the example is natural, but the definition is too broad because it could also describe a racket or a hockey stick.
- `bat-club/B2`: judge: The definition is clear at B2, but describing the bat as flat excludes baseball bats, even though the example naturally uses the baseball sense.
- `match-game/B2`: judge: The definition is clear at B2 but limits matches to sports, while the dictionary meaning also covers other two-sided contests, such as chess matches; the example is natural and uses the intende
- `row-boat/A2`: judge: The definition uses simple language, but “long poles” could mean something other than oars; the example is natural and uses the intended meaning.
- `row-boat/B2`: judge: The definition is easy enough for B2 learners, but “long poles” does not accurately describe oars; the example is natural and uses the intended meaning.
- `fair-just/A2`: judge: The definition uses simple language and the example is natural, but being fair means not showing favoritism, not refusing to give extra help to someone who needs it.
- `fair-just/B2`: judge: The definition is suitable for B2, but “not giving special help to anyone” is too restrictive because giving someone extra help is not necessarily favoritism; the example uses “fair” correctly 
- `cold-temp/A2`: judge: “Not high” can include moderate temperatures, so the definition is too broad, but the example is natural and uses “cold” correctly.
- `cold-temp/B2`: judge: The definition is suitable for B2 but makes cold sound like a matter of comfort rather than simply low temperature; the example is natural and uses the intended meaning.
- `key-important/A2`: judge: Both texts convey the intended meaning, but “necessary for success” is harder than the A2 gloss “very important,” and the example is natural English but uses vocabulary and a sentence pattern t
- `key-important/B2`: judge: The definition unnecessarily limits 'very important' to success or achieving a goal, though both the wording and the natural example suit B2 learners.
- `plant-put/A2`: judge: “Small living thing” is too broad because it can include animals, and “soil” is less suited to A2 than “ground.”
- `plant-put/B2`: judge: The definition and example suit B2, and the example uses the intended meaning naturally, but “small living thing” is broader than “young plant.”
- `date-romantic/A2`: judge: The definition wrongly suggests that dating requires love, leaves out the idea of going out regularly, and uses the phrase “romantic relationship,” which may be difficult for A2 learners.
- `left-side/A2`: judge: The definition is clear for A2 learners, but the natural example uses “left” as an adverb of direction rather than as an adjective describing a side of the body.
- `mean-intend/A2`: judge: The definition uses simple language, but “want to” expresses desire rather than intention; the example naturally asks what someone intended to say.
- `train-railway/A2`: judge: The definition and example both use the intended meaning, and the example sounds natural, but the definition’s relative clause with the passive phrase “are pulled by” may be too complex for A2 
