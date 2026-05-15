
-- Allow teachers and admins to insert notifications (e.g. announce exam, mark entered).
CREATE POLICY "notifications_staff_insert"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'teacher'::public.app_role)
);

-- Allow users to mark their own notifications as read.
CREATE POLICY "notifications_self_update"
ON public.notifications
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Realtime stream for notifications.
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
