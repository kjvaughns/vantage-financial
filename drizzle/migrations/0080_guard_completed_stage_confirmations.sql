CREATE OR REPLACE FUNCTION public.guard_interview_confirmations() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE booking_changed boolean; completed_stage boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.interview_booking_confirmed_at := NULL;
    NEW.interview_same_day_confirmed_at := NULL;
    RETURN NEW;
  END IF;
  booking_changed := NEW.scheduled_event_id IS DISTINCT FROM OLD.scheduled_event_id
    OR NEW.scheduled_event_start IS DISTINCT FROM OLD.scheduled_event_start
    OR (NEW.scheduled_event_start IS NULL AND NEW.overview_scheduled_at IS DISTINCT FROM OLD.overview_scheduled_at)
    OR (OLD.overview_scheduled_at IS NOT NULL AND NEW.overview_scheduled_at IS NULL);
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
    IF COALESCE(NEW.scheduled_event_start, NEW.overview_scheduled_at) IS NULL THEN RAISE EXCEPTION 'Schedule the interview before confirming attendance.'; END IF;
  END IF;
  IF NEW.overview_completed_at IS NOT NULL AND OLD.overview_completed_at IS NULL AND NEW.recruiting_status = 'no_show' THEN
    NEW.recruiting_status := 'pending';
  END IF;
  RETURN NEW;
END $$;