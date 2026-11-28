ALTER TABLE public.training_roleplay_attempts ADD COLUMN practice_only boolean NOT NULL DEFAULT false;
CREATE INDEX roleplay_profile_mode_idx ON public.training_roleplay_attempts(profile_id,practice_only,created_at DESC);
CREATE OR REPLACE FUNCTION public.guard_roleplay_homework() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.submission_id IS NOT NULL AND NEW.practice_only THEN RAISE EXCEPTION 'On-demand practice cannot be submitted as homework'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER roleplay_homework_guard BEFORE INSERT OR UPDATE ON public.training_roleplay_attempts FOR EACH ROW EXECUTE FUNCTION public.guard_roleplay_homework();
COMMENT ON COLUMN public.training_roleplay_attempts.practice_only IS 'On-demand practice: independent of daily gates; legacy day_id is an internal anchor and must not be counted as daily training.';