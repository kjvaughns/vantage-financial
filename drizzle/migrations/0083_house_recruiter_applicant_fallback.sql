CREATE OR REPLACE FUNCTION public.assign_applicant_upline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_house_recruiter uuid;
BEGIN
  IF auth.uid() IS NOT NULL AND ((TG_OP='INSERT' AND NEW.upline_override_id IS NOT NULL) OR (TG_OP='UPDATE' AND NEW.upline_override_id IS DISTINCT FROM OLD.upline_override_id)) THEN
    RAISE EXCEPTION 'Manual upline changes require the authorized hierarchy action';
  END IF;

  -- Direct company leads belong to the configured house recruiter instead of
  -- remaining invisible in recruiter-scoped lists and calendars.
  IF NEW.assigned_recruiter_id IS NULL THEN
    SELECT nullif(trim(s.value), '')::uuid
      INTO v_house_recruiter
      FROM public.system_settings s
     WHERE s.key = 'house_recruiter_profile_id';
    IF v_house_recruiter IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = v_house_recruiter
         AND p.is_active = true
         AND p.can_receive_applicants = true
    ) THEN
      NEW.assigned_recruiter_id := v_house_recruiter;
    END IF;
  END IF;

  NEW.assigned_manager_id := coalesce(
    NEW.upline_override_id,
    public.resolve_applicant_upline(coalesce(NEW.assigned_recruiter_id, NEW.referred_by_profile_id, NEW.original_recruiter_id))
  );
  RETURN NEW;
END;
$function$;