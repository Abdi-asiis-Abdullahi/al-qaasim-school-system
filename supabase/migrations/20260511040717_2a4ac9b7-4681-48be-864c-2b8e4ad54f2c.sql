CREATE OR REPLACE FUNCTION public.cleanup_on_exam_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.notifications WHERE exam_id = OLD.id;
  DELETE FROM public.marks WHERE exam_id = OLD.id;
  RETURN OLD;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.cleanup_on_exam_delete() FROM PUBLIC, anon, authenticated;
