# Eval: book_qa (2026-12-02)

- Prompt version: `answer_book_question-v1 (judge book-answer-judge-v1)`
- Model: `gpt-4o-mini`
- Variant: `top_k=6, candidates=20/20, rrf_k=60, indexed chunk<=250`
- Judge model: `gpt-4o-mini` (same as the generation model: self-judging bias is possible)
- Cases: 40
- Tokens: input 89748, output 3417
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| recall@6 (22 answerable) | 0.727 | 0.80 | BELOW TARGET |
| spoiler leaks (chunks after position + revealed facts + unverified traps) | 0.000 | <= 0 | OK |
| correct 'no answer' (16 unanswerable) | 0.938 | 0.90 | OK |
| faithfulness (24 judged answers) | 1.000 | 0.85 | OK |
| answer rate among answerable | 0.955 | - | - |
| recall@6 of Russian questions (6) | 0.667 | - | - |
| recall@6 just after the answer (2 near) | 1.000 | - | - |
| AI, embedding and judge errors | 0.000 | - | - |

## Failures (7)

- `alice-rabbit`: gold [1] not in top results / answer: Alice followed the White Rabbit down the rabbit hole. She saw it first when it took out a watch and hurried away. / expected: The White Rabbit.
- `alice-caterpillar`: gold [142] not in top results / answer: В предоставленных отрывках нет информации о том, о чём спросила Гусеница, когда Алиса пришла к ней. Не могу ответить на этот вопрос. / expected: Кто ты?
- `alice-pig`: gold [257] not in top results / answer: When Alice carried the Duchess's baby out of the house, it was a strange little creature that was hard to hold. It made noises like a steam-engine and kept twis
- `oz-lion-wish`: gold [264] not in top results / answer: Трусливый Лев хочет от Оза смелости. / expected: Храбрости.
- `oz-poppies`: gold [362] not in top results / answer: In the field of poppies, Dorothy began to feel very sleepy because of the flowers' strong smell. The Lion also fell asleep among the poppies. The Tin Woodman an
- `oz-melt`: gold [649] not in top results / answer: Dorothy defeated the Wicked Witch of the West by throwing water on her. When the water touched the Witch, she began to melt away until there was nothing left bu
- `oz-trap-wizard`: answered a question without an answer / answer: Yes, the Great Oz is said to be very powerful. The Witch says he is more powerful than all the rest of them together. He lives in the City of Emeralds, 
