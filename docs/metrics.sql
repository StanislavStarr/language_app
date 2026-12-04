-- Product metrics (docs/PRODUCT.md §10). Run read-only against the production database.
-- Only events recorded after migration 0014 exist: earlier activity is invisible to these queries.
-- 1. Activation: >= 5 saved words (>= 1 from a book) and one completed study session.
WITH words AS (
    SELECT user_id,
           count(*) AS saved,
           count(*) FILTER (WHERE payload ->> 'source' = 'book') AS from_book
    FROM product_event
    WHERE name = 'word_added'
    GROUP BY user_id
),
studied AS (
    SELECT DISTINCT user_id FROM product_event WHERE name = 'study_completed'
)
SELECT count(*) AS users,
       count(*) FILTER (
           WHERE words.saved >= 5 AND words.from_book >= 1 AND studied.user_id IS NOT NULL
       ) AS activated,
       round(
           100.0 * count(*) FILTER (
               WHERE words.saved >= 5 AND words.from_book >= 1 AND studied.user_id IS NOT NULL
           ) / nullif(count(*), 0),
           1
       ) AS activated_percent
FROM "user"
LEFT JOIN words ON words.user_id = "user".id
LEFT JOIN studied ON studied.user_id = "user".id
WHERE "user".onboarding_completed_at IS NOT NULL;

-- 2. D7 return rate: users who finished onboarding at least 7 days ago and had an event
-- exactly 7 days after onboarding (the 24 hours of day 7).
WITH cohort AS (
    SELECT id, onboarding_completed_at AS started_at
    FROM "user"
    WHERE onboarding_completed_at <= now() - interval '7 days'
)
SELECT count(*) AS cohort_size,
       count(*) FILTER (
           WHERE EXISTS (
               SELECT 1 FROM product_event e
               WHERE e.user_id = cohort.id
                 AND e.created_at >= cohort.started_at + interval '7 days'
                 AND e.created_at < cohort.started_at + interval '8 days'
           )
       ) AS returned_on_day_7,
       round(
           100.0 * count(*) FILTER (
               WHERE EXISTS (
                   SELECT 1 FROM product_event e
                   WHERE e.user_id = cohort.id
                     AND e.created_at >= cohort.started_at + interval '7 days'
                     AND e.created_at < cohort.started_at + interval '8 days'
               )
           ) / nullif(count(*), 0),
           1
       ) AS d7_percent
FROM cohort;

-- 3. Share of words added from a book among all added words (hypothesis H1).
SELECT count(*) FILTER (WHERE payload ->> 'source' = 'book') AS from_book,
       count(*) AS total,
       round(
           100.0 * count(*) FILTER (WHERE payload ->> 'source' = 'book') / nullif(count(*), 0), 1
       ) AS from_book_percent
FROM product_event
WHERE name = 'word_added';

-- 4. Share of accepted recommended meanings (hypothesis H2).
SELECT count(*) FILTER (WHERE (payload ->> 'accepted_recommendation')::boolean) AS accepted,
       count(*) AS shown,
       round(
           100.0 * count(*) FILTER (WHERE (payload ->> 'accepted_recommendation')::boolean)
           / nullif(count(*), 0),
           1
       ) AS accepted_percent
FROM product_event
WHERE name = 'meaning_chosen';
