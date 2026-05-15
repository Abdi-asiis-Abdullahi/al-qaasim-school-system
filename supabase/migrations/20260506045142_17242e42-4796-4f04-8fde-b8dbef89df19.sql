
-- Merge duplicates
WITH agg AS (
  SELECT student_id, month, SUM(amount) AS total_amount, SUM(paid_amount) AS total_paid
  FROM public.fees GROUP BY student_id, month HAVING COUNT(*) > 1
),
keepers AS (
  SELECT DISTINCT ON (student_id, month) id, student_id, month
  FROM public.fees ORDER BY student_id, month, created_at ASC
)
UPDATE public.fees f
SET amount = a.total_amount, paid_amount = a.total_paid
FROM agg a, keepers k
WHERE f.id = k.id AND k.student_id = a.student_id AND k.month = a.month;

DELETE FROM public.fees f
USING (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY student_id, month ORDER BY created_at ASC) AS rn
    FROM public.fees
  ) x WHERE rn > 1
) d
WHERE f.id = d.id;

UPDATE public.fees SET status = CASE
  WHEN paid_amount >= amount THEN 'paid'::payment_status
  WHEN paid_amount > 0 THEN 'pending'::payment_status
  ELSE 'unpaid'::payment_status
END;

CREATE UNIQUE INDEX IF NOT EXISTS fees_student_month_uniq ON public.fees(student_id, month);
