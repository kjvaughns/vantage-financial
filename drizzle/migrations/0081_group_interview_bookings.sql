ALTER TABLE public.applicants DROP CONSTRAINT applicants_scheduled_event_id_key;
CREATE INDEX applicants_scheduled_event_id_idx ON public.applicants (scheduled_event_id) WHERE scheduled_event_id IS NOT NULL;
ALTER TABLE public.applicants ADD COLUMN scheduled_event_seat_id text;
COMMENT ON COLUMN public.applicants.scheduled_event_id IS 'Calendar booking id. Group sessions share one id across every attendee.';
COMMENT ON COLUMN public.applicants.scheduled_event_seat_id IS 'This applicant''s own seat in a shared group session; null for one-on-one bookings.';

-- One definition of "this applicant has an interview time", shared by every confirmation rule.
CREATE OR REPLACE FUNCTION public.applicant_interview_at(a public.applicants)
 RETURNS timestamptz
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(a.scheduled_event_start, a.overview_scheduled_at,
    CASE WHEN a.calendly_scheduled_at IS NOT NULL THEN a.requested_overview_at END);
$fn$;

CREATE OR REPLACE FUNCTION public.guard_interview_confirmations()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE booking_changed boolean; completed_stage boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.interview_booking_confirmed_at := NULL;
    NEW.interview_same_day_confirmed_at := NULL;
    RETURN NEW;
  END IF;
  booking_changed := public.applicant_interview_at(NEW) IS DISTINCT FROM public.applicant_interview_at(OLD)
    OR (OLD.scheduled_event_id IS NOT NULL AND NEW.scheduled_event_id IS DISTINCT FROM OLD.scheduled_event_id);
  IF NEW.current_stage_id IS DISTINCT FROM OLD.current_stage_id THEN
    SELECT EXISTS(SELECT 1 FROM public.pipeline_stages WHERE id = NEW.current_stage_id AND slug = 'interview-completed') INTO completed_stage;
    IF completed_stage THEN NEW.overview_completed_at := COALESCE(NEW.overview_completed_at, now()); END IF;
  END IF;
  IF booking_changed THEN
    NEW.interview_booking_confirmed_at := NULL;
    NEW.interview_same_day_confirmed_at := NULL;
  ELSIF NEW.interview_booking_confirmed_at IS DISTINCT FROM OLD.interview_booking_confirmed_at
     OR NEW.interview_same_day_confirmed_at IS DISTINCT FROM OLD.interview_same_day_confirmed_at THEN
    IF NEW.overview_completed_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.pipeline_stages WHERE id=NEW.current_stage_id AND slug='interview-completed') THEN RAISE EXCEPTION 'This interview is completed. Confirmations are read-only.'; END IF;
    IF public.applicant_interview_at(NEW) IS NULL THEN RAISE EXCEPTION 'Schedule the interview before confirming attendance.'; END IF;
  END IF;
  IF NEW.overview_completed_at IS NOT NULL AND OLD.overview_completed_at IS NULL AND NEW.recruiting_status = 'no_show' THEN
    NEW.recruiting_status := 'pending';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.log_interview_confirmations()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE booking_changed boolean;
BEGIN
  booking_changed := public.applicant_interview_at(NEW) IS DISTINCT FROM public.applicant_interview_at(OLD)
    OR (OLD.scheduled_event_id IS NOT NULL AND NEW.scheduled_event_id IS DISTINCT FROM OLD.scheduled_event_id);
  IF NEW.interview_booking_confirmed_at IS DISTINCT FROM OLD.interview_booking_confirmed_at THEN
    INSERT INTO public.applicant_activities(applicant_id,event_type,summary,actor_id,data) VALUES
      (NEW.id,'interview_confirmation', CASE WHEN NEW.interview_booking_confirmed_at IS NOT NULL THEN 'Booking confirmation — applicant confirmed they will attend' WHEN booking_changed THEN 'Booking confirmation reset — interview booking changed or removed' ELSE 'Booking confirmation unchecked' END, auth.uid(), jsonb_build_object('confirmation','booking','previous_at',OLD.interview_booking_confirmed_at,'confirmed_at',NEW.interview_booking_confirmed_at));
  END IF;
  IF NEW.interview_same_day_confirmed_at IS DISTINCT FROM OLD.interview_same_day_confirmed_at THEN
    INSERT INTO public.applicant_activities(applicant_id,event_type,summary,actor_id,data) VALUES
      (NEW.id,'interview_confirmation', CASE WHEN NEW.interview_same_day_confirmed_at IS NOT NULL THEN 'Same-day confirmation — applicant confirmed they will attend' WHEN booking_changed THEN 'Same-day confirmation reset — interview booking changed or removed' ELSE 'Same-day confirmation unchecked' END, auth.uid(), jsonb_build_object('confirmation','same_day','previous_at',OLD.interview_same_day_confirmed_at,'confirmed_at',NEW.interview_same_day_confirmed_at));
  END IF;
  IF NEW.overview_completed_at IS NOT NULL AND OLD.overview_completed_at IS NULL THEN
    UPDATE public.applicant_sequences SET status='stopped', next_send_at=NULL, stop_reason='Interview completed', updated_at=now() WHERE applicant_id=NEW.id AND kind='no_show_followup' AND status='active';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.set_interview_confirmation(_id uuid, _action text, _value boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE a public.applicants; saved_id uuid; changed boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to update this applicant.'; END IF;
  IF _action NOT IN ('booking','same_day','no_show') OR _action IS NULL OR _value IS NULL THEN RAISE EXCEPTION 'Invalid interview action.'; END IF;
  SELECT * INTO a FROM public.applicants WHERE id=_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Applicant not found or you cannot edit this applicant.'; END IF;
  IF a.overview_completed_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.pipeline_stages WHERE id=a.current_stage_id AND slug='interview-completed') THEN RAISE EXCEPTION 'This interview is completed. Confirmations are read-only.'; END IF;
  IF public.applicant_interview_at(a) IS NULL THEN RAISE EXCEPTION 'Schedule the interview before confirming attendance.'; END IF;
  IF _action='no_show' AND NOT _value THEN RAISE EXCEPTION 'Use interview completion or applicant status to clear No Show.'; END IF;
  changed := CASE _action WHEN 'booking' THEN (a.interview_booking_confirmed_at IS NOT NULL) IS DISTINCT FROM _value WHEN 'same_day' THEN (a.interview_same_day_confirmed_at IS NOT NULL) IS DISTINCT FROM _value ELSE a.recruiting_status IS DISTINCT FROM 'no_show' END;
  UPDATE public.applicants SET
    interview_booking_confirmed_at=CASE WHEN _action='booking' THEN CASE WHEN _value THEN COALESCE(a.interview_booking_confirmed_at,now()) ELSE NULL END ELSE a.interview_booking_confirmed_at END,
    interview_same_day_confirmed_at=CASE WHEN _action='same_day' THEN CASE WHEN _value THEN COALESCE(a.interview_same_day_confirmed_at,now()) ELSE NULL END ELSE a.interview_same_day_confirmed_at END,
    recruiting_status=CASE WHEN _action='no_show' THEN 'no_show' ELSE a.recruiting_status END
    WHERE id=_id RETURNING id INTO saved_id;
  IF saved_id IS NULL THEN RAISE EXCEPTION 'You cannot edit this applicant.'; END IF;
  RETURN jsonb_build_object('ok',true,'changed',changed);
END $function$;

GRANT EXECUTE ON FUNCTION public.applicant_interview_at(public.applicants) TO authenticated, service_role;
