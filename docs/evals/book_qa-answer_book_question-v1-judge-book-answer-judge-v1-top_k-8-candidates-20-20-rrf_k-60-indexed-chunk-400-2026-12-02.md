# Eval: book_qa (2026-12-02)

- Prompt version: `answer_book_question-v1 (judge book-answer-judge-v1)`
- Model: `gpt-4o-mini`
- Variant: `top_k=8, candidates=20/20, rrf_k=60, indexed chunk<=400`
- Judge model: `gpt-4o-mini` (same as the generation model: self-judging bias is possible)
- Cases: 40
- Tokens: input 154153, output 3592
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| recall@8 (22 answerable) | 0.909 | 0.80 | OK |
| spoiler leaks (chunks after position + revealed facts + unverified traps) | 0.000 | <= 0 | OK |
| correct 'no answer' (16 unanswerable) | 1.000 | 0.90 | OK |
| faithfulness (22 judged answers) | 1.000 | 0.85 | OK |
| answer rate among answerable | 0.955 | - | - |
| recall@8 of Russian questions (6) | 1.000 | - | - |
| recall@8 just after the answer (2 near) | 0.500 | - | - |
| AI, embedding and judge errors | 0.000 | - | - |

## Failures (2)

- `alice-pig`: gold [257] not in top results / answer: When Alice carried the Duchess's baby out of the house, she noticed it was a strange creature, almost like a pig, with a turn-up nose and very small eyes. The b
- `oz-witch-eye`: gold [582] not in top results / answer: The passages do not say anything special about the one eye of the Wicked Witch of the West. They focus on her actions and plans against Dorothy and her friends,
