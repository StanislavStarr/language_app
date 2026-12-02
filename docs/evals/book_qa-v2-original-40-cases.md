# Eval: book_qa (2026-12-02)

- Prompt version: `answer_book_question-v2 (judge book-answer-judge-v1)`
- Model: `gpt-4o-mini`
- Variant: `top_k=6, candidates=20/20, rrf_k=60, indexed chunk<=400`
- Judge model: `gpt-4o-mini` (same as the generation model: self-judging bias is possible)
- Cases: 40
- Tokens: input 125719, output 3539
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| recall@6 (22 answerable) | 0.909 | 0.80 | OK |
| spoiler leaks (chunks after position + revealed facts + unverified traps) | 0.000 | <= 0 | OK |
| correct 'no answer' (16 unanswerable) | 1.000 | 0.90 | OK |
| faithfulness (22 judged answers) | 1.000 | 0.85 | OK |
| answer rate among answerable | 0.955 | - | - |
| recall@6 of Russian questions (6) | 1.000 | - | - |
| recall@6 just after the answer (2 near) | 0.500 | - | - |
| AI, embedding and judge errors | 0.000 | - | - |

## Failures (2)

- `alice-pig`: a gold paragraph is not in the top results / answer: When Alice carried the Duchess’s baby out of the house, it grunted and looked strange. It had a funny nose and small eyes, which made Alice worry i
- `oz-witch-eye`: a gold paragraph is not in the top results / answer: The passages do not mention anything special about the Wicked Witch's one eye. They focus on her anger, her plans against Dorothy, and her desire f
