-- Add link column to notifications
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS link text;

-- Relax exams read so every authenticated user can see all scheduled exams
DROP POLICY IF EXISTS exams_read_auth ON public.exams;
CREATE POLICY exams_read_auth ON public.exams
  FOR SELECT TO authenticated
  USING (true);

-- Relax teacher marks write so any teacher can enter marks for any scheduled exam
DROP POLICY IF EXISTS marks_teacher_write ON public.marks;
CREATE POLICY marks_teacher_write ON public.marks
  FOR ALL TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR (has_role(auth.uid(), 'teacher'::app_role) AND exam_id IS NOT NULL)
  )
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role)
    OR (has_role(auth.uid(), 'teacher'::app_role) AND exam_id IS NOT NULL)
  );

-- Broaden marks read so any teacher can see marks for any scheduled exam they may have entered
DROP POLICY IF EXISTS marks_read ON public.marks;
CREATE POLICY marks_read ON public.marks
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'teacher'::app_role)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = marks.student_id AND s.user_id = auth.uid())
  );
