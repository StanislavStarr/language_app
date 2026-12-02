# Eval: book_qa (2026-12-02)

- Prompt version: `answer_book_question-v2 (judge book-answer-judge-v1)`
- Model: `gpt-4o-mini`
- Variant: `top_k=6, candidates=20/20, rrf_k=60, indexed chunk<=400`
- Judge model: `gpt-4o-mini` (same as the generation model: self-judging bias is possible)
- Cases: 50
- Tokens: input 158390, output 4370
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| recall@6 (28 answerable) | 0.893 | 0.80 | OK |
| spoiler leaks (chunks after position + revealed facts + unverified traps) | 0.000 | <= 0 | OK |
| correct 'no answer' (20 unanswerable) | 1.000 | 0.90 | OK |
| faithfulness (26 judged answers) | 1.000 | 0.85 | OK |
| answer rate among answerable | 0.893 | - | - |
| recall@6 of Russian questions (8) | 0.875 | - | - |
| recall@6 just after the answer (2 near) | 0.500 | - | - |
| AI, embedding and judge errors | 0.000 | - | - |

## Failures (3)

- `alice-pig`: a gold paragraph is not in the top results / answer: When Alice carried the Duchess's baby out of the house, it was very strange and grunted a lot. Alice thought it might turn into a pig because it ha
- `oz-witch-eye`: a gold paragraph is not in the top results / answer: The passages do not mention anything about the Wicked Witch's eye. So, I cannot answer this question based on the text you provided. / expected: It
- `series-cards`: a gold paragraph is not in the top results / answer: В прочитанных отрывках нет информации о том, что Алиса сказала Королеве в конце истории. Поэтому не могу ответить на этот вопрос. / expected: Что о
