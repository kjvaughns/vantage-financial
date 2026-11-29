ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS release_access text NOT NULL DEFAULT 'none';
ALTER TABLE public.courses ADD CONSTRAINT courses_release_access_check CHECK (release_access IN ('none','full','any'));
UPDATE public.courses SET release_access = 'any' WHERE slug IN ('vantage-financial-release-course','advanced-sales-course');

ALTER TABLE public.applicants
  ADD COLUMN IF NOT EXISTS release_status text,
  ADD COLUMN IF NOT EXISTS release_conditions text,
  ADD COLUMN IF NOT EXISTS release_decided_at timestamptz,
  ADD COLUMN IF NOT EXISTS release_decided_by uuid;
ALTER TABLE public.applicants ADD CONSTRAINT applicants_release_status_check CHECK (release_status IS NULL OR release_status IN ('full','conditional','try_again','failed'));
UPDATE public.applicants SET release_status = 'full' WHERE release_passed_at IS NOT NULL AND release_status IS NULL;

CREATE OR REPLACE FUNCTION public.course_release_ok(_access text, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _access = 'none'
    OR public.academy_can_manage(_uid)
    OR NOT EXISTS (SELECT 1 FROM public.applicants WHERE portal_profile_id = _uid)
    OR EXISTS (
      SELECT 1 FROM (
        SELECT release_status FROM public.applicants WHERE portal_profile_id = _uid ORDER BY created_at DESC LIMIT 1
      ) a
      WHERE a.release_status = 'full' OR (_access = 'any' AND a.release_status = 'conditional')
    )
$$;
REVOKE EXECUTE ON FUNCTION public.course_release_ok(text, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.course_release_ok(text, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS modules_read ON public.course_modules;
CREATE POLICY modules_read ON public.course_modules FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_modules.course_id
    AND ((c.status = 'published' AND public.course_release_ok(c.release_access, (select auth.uid()))) OR public.academy_can_manage((select auth.uid())))));

DROP POLICY IF EXISTS lessons_read ON public.course_lessons;
CREATE POLICY lessons_read ON public.course_lessons FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.course_modules m JOIN public.courses c ON c.id = m.course_id
    WHERE m.id = course_lessons.module_id
    AND ((c.status = 'published' AND public.course_release_ok(c.release_access, (select auth.uid()))) OR public.academy_can_manage((select auth.uid())))));