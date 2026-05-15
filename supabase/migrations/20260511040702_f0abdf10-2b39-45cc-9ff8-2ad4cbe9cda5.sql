-- Add re_exam to exam_type enum
ALTER TYPE public.exam_type ADD VALUE IF NOT EXISTS 're_exam';

-- Add exam_id to notifications for cascade clean-up on exam delete
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS exam_id uuid;
CREATE INDEX IF NOT EXISTS notifications_exam_id_idx ON public.notifications(exam_id);

-- Update validate_marks function to support re_exam (max 50)
CREATE OR REPLACE FUNCTION public.validate_marks()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE expected_max NUMERIC;
BEGIN
  expected_max := CASE NEW.exam_type
    WHEN 'monthly' THEN 10
    WHEN 'midterm' THEN 30
    WHEN 'final' THEN 50
    WHEN 're_exam' THEN 50
  END;
  NEW.max_score := expected_max;
  IF NEW.score < 0 OR NEW.score > expected_max THEN
    RAISE EXCEPTION 'Score % out of range 0-% for % exam', NEW.score, expected_max, NEW.exam_type;
  END IF;
  RETURN NEW;
END;
$function$;

-- When an exam is deleted, remove its notifications and marks
CREATE OR REPLACE FUNCTION public.cleanup_on_exam_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.notifications WHERE exam_id = OLD.id;
  DELETE FROM public.marks WHERE exam_id = OLD.id;
  RETURN OLD;
END;
$function$;

DROP TRIGGER IF EXISTS exams_cleanup_on_delete ON public.exams;
CREATE TRIGGER exams_cleanup_on_delete
  BEFORE DELETE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_on_exam_delete();
