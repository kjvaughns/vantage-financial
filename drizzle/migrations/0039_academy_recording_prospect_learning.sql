ALTER TABLE public.recordings ADD COLUMN use_for_sales_coach boolean NOT NULL DEFAULT false, ADD COLUMN sales_coach_guidance jsonb, ADD COLUMN sales_coach_source_hash text, ADD COLUMN sales_coach_learning_status text NOT NULL DEFAULT 'not_started', ADD COLUMN sales_coach_learning_error text;
ALTER TABLE public.recordings ALTER COLUMN use_for_sales_coach SET DEFAULT true;
ALTER TABLE public.recordings ADD CONSTRAINT recordings_learning_status CHECK (sales_coach_learning_status IN ('not_started','processing','ready','failed'));
CREATE FUNCTION public.invalidate_recording_prospect_learning() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF NEW.video_url IS DISTINCT FROM OLD.video_url OR NEW.file_path IS DISTINCT FROM OLD.file_path OR NEW.use_for_sales_coach IS DISTINCT FROM OLD.use_for_sales_coach THEN
NEW.sales_coach_guidance:=NULL; NEW.sales_coach_source_hash:=NULL; NEW.sales_coach_learning_status:='not_started'; NEW.sales_coach_learning_error:=NULL;
END IF; RETURN NEW; END; $$;
CREATE TRIGGER recordings_invalidate_prospect_learning BEFORE UPDATE ON public.recordings FOR EACH ROW EXECUTE FUNCTION public.invalidate_recording_prospect_learning();
COMMENT ON COLUMN public.recordings.sales_coach_guidance IS 'De-identified client behavior lessons for prospect roleplay, not Gold Standard grading or model fine-tuning.';