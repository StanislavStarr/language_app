# Eval: text_translation (2026-12-27)

- Prompt version: `translate_text-v1 (judge translation-judge-v1)`
- Model: `claude-haiku-5-5`
- Variant: `thinking disabled`
- Judge model: `gpt-6.2-sol`
- Cases: 25
- Tokens: input 19614, output 2104
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| pass rate (judge) | 0.840 | 0.90 | BELOW TARGET |
| requests that failed (AI or judge error) | 0.000 | - | - |

## Failures (4)

- `give-up`: Через час он бросил попытки открыть дверь.: «Бросил попытки» естественно передаёт смысл отрывка, но кандидат переводит всё предложение, а не только выделенную фразу.
- `phrasal-2`: Я больше не могу терпеть этот шум.: The candidate naturally conveys «терпеть шум», but also translates the rest of the sentence with «Я больше не могу».
- `idiom-1`: Возьми зонтик, на улице льёт как из ведра.: «Льёт как из ведра» естественно передаёт смысл отрывка, но «Возьми зонтик» переводит часть предложения, не входящую в отрывок.
- `idiom-3`: чувствую себя немного не в своей тарелке: «Не в своей тарелке» обычно означает, что человеку неловко или не по себе, а не что он нездоров, и «немного» передаёт слова ‘a bit’ за пределами отрывка.
