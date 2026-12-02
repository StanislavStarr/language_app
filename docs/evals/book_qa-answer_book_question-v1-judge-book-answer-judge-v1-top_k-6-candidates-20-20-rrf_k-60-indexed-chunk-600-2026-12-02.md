# Eval: book_qa (2026-12-02)

- Prompt version: `answer_book_question-v1 (judge book-answer-judge-v1)`
- Model: `gpt-4o-mini`
- Variant: `top_k=6, candidates=20/20, rrf_k=60, indexed chunk<=600`
- Judge model: `gpt-4o-mini` (same as the generation model: self-judging bias is possible)
- Cases: 40
- Tokens: input 165600, output 3488
- Approximate cost: not configured

## Metrics

| Metric | Value | Target | Verdict |
| --- | --- | --- | --- |
| recall@6 (22 answerable) | 0.909 | 0.80 | OK |
| spoiler leaks (chunks after position + revealed facts + unverified traps) | 0.000 | <= 0 | OK |
| correct 'no answer' (16 unanswerable) | 0.938 | 0.90 | OK |
| faithfulness (22 judged answers) | 1.000 | 0.85 | OK |
| answer rate among answerable | 0.909 | - | - |
| recall@6 of Russian questions (6) | 0.667 | - | - |
| recall@6 just after the answer (2 near) | 0.500 | - | - |
| AI, embedding and judge errors | 0.000 | - | - |

## Failures (3)

- `oz-lion-wish`: gold [264] not in top results / answer: Трусливый Лев хочет получить от Оза coragem. / expected: Храбрости.
- `oz-kalidah`: gold [296] not in top results / answer: В данном отрывке нет упоминания о Калидах. Упоминаются только Маджини и Ведьма Севера. Текст не отвечает на ваш вопрос о Калидах. / expected: Чудовища с телом м
- `oz-trap-wizard`: answered a question without an answer / answer: Yes, the Great Oz is said to be more powerful than all the other wizards. The Witch mentioned that he is the Great Wizard and lives in the City of Emera
