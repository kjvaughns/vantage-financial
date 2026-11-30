CREATE OR REPLACE FUNCTION public.dialer_release_ok(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _uid AND is_active = true)
 AND (
   EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('super_admin','admin','manager','leader'))
   OR EXISTS (
     SELECT 1 FROM (SELECT release_status, release_passed_at, cleared_to_call_at FROM public.applicants WHERE portal_profile_id = _uid ORDER BY created_at DESC, id DESC LIMIT 1) a
     WHERE a.release_status IN ('full', 'conditional')
       OR (a.release_status IS NULL AND (a.release_passed_at IS NOT NULL OR a.cleared_to_call_at IS NOT NULL))
   )
 )
$$;
REVOKE EXECUTE ON FUNCTION public.dialer_release_ok(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.dialer_release_ok(uuid) TO authenticated, service_role;

UPDATE public.applicants SET release_status = 'full', release_decided_at = now()
WHERE portal_profile_id IS NOT NULL AND release_status IS NULL;