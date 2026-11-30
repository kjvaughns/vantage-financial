CREATE POLICY enrollments_read_team ON public.enrollments FOR SELECT TO authenticated
  USING (public.can_access_user((select auth.uid()), user_id) OR public.is_training_reviewer((select auth.uid())));
CREATE POLICY progress_read_team ON public.lesson_progress FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.enrollments e WHERE e.id = lesson_progress.enrollment_id
    AND (public.can_access_user((select auth.uid()), e.user_id) OR public.is_training_reviewer((select auth.uid())))));