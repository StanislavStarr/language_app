# Eval: book_qa (2026-12-02)

- Prompt version: `answer_book_question-v1 (judge book-answer-judge-v1)`
- Model: `gpt-4o-mini`
- Variant: `top_k=4, candidates=20/20, rrf_k=60, indexed chunk<=400`
- Judge model: `gpt-4o-mini` (same as the generation model: self-judging bias is possible)
- Cases: 40
- Tokens: input 93142, output 3337
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| recall@4 (22 answerable) | 0.818 | 0.80 | OK |
| spoiler leaks (chunks after position + revealed facts + unverified traps) | 0.000 | <= 0 | OK |
| correct 'no answer' (16 unanswerable) | 1.000 | 0.90 | OK |
| faithfulness (21 judged answers) | 1.000 | 0.85 | OK |
| answer rate among answerable | 0.909 | - | - |
| recall@4 of Russian questions (6) | 0.833 | - | - |
| recall@4 just after the answer (2 near) | 0.500 | - | - |
| AI, embedding and judge errors | 0.000 | - | - |

## Failures (4)

- `alice-pig`: gold [257] not in top results / answer: When Alice carried the Duchess's baby out of the house, she noticed it was a strange-looking creature. It had a turn-up nose and very small eyes, and Alice thou
- `alice-cat-mad`: gold [269] not in top results / answer: В отрывках, которые я читал, Чеширский Кот не говорит о жителях страны. Он только упоминается как кот, который улыбается, но никакой информации о том, что он го
- `oz-poppies`: gold [362] not in top results / answer: In the field of poppies, Dorothy fell asleep because of the flowers' smell. The Lion also fell asleep nearby, too heavy for anyone to lift. The Scarecrow and th
- `oz-witch-eye`: gold [582] not in top results / answer: The passages do not mention anything special about the Wicked Witch's one eye. They focus on her anger, her plans, and her tricks against Dorothy. So, the read 
