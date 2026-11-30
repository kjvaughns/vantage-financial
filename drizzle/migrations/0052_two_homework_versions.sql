CREATE OR REPLACE FUNCTION public.enforce_homework_version_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='submitted' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.profile_id::text || ':' || NEW.day_id::text, 0));
  IF (SELECT count(*) FROM public.training_submissions WHERE profile_id=NEW.profile_id AND day_id=NEW.day_id AND status='submitted' AND id<>NEW.id)>=2 THEN
   RAISE EXCEPTION 'You can submit up to 2 homework versions. Replace a waiting version or wait for review.';
  END IF;
 END IF;
 RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.enforce_homework_version_limit() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER homework_version_limit BEFORE INSERT OR UPDATE OF status ON public.training_submissions FOR EACH ROW EXECUTE FUNCTION public.enforce_homework_version_limit();
CREATE OR REPLACE FUNCTION public.submit_training_roleplay_versions(_attempt uuid,_profile uuid,_note text,_replace uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.training_roleplay_attempts; d public.training_days; v_sub uuid; v_app public.applicants; q public.training_day_quizzes;
BEGIN
 SELECT * INTO a FROM public.training_roleplay_attempts WHERE id=_attempt AND profile_id=_profile FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Practice attempt not found'; END IF;
 IF a.practice_only THEN RAISE EXCEPTION 'On-demand practice does not count as homework'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_profile::text || ':' || a.day_id::text, 0));
 IF a.submission_id IS NOT NULL THEN RETURN jsonb_build_object('id',a.submission_id,'existing',true); END IF;
 SELECT * INTO d FROM public.training_days WHERE id=a.day_id AND is_published=true FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Training day unavailable'; END IF;
 IF a.status<>'ready' OR a.media_path IS NULL OR a.review_id IS NULL THEN RAISE EXCEPTION 'Save the recording before submitting'; END IF;
 IF a.difficulty<>'intermediate' THEN RAISE EXCEPTION 'Official homework uses Intermediate difficulty'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.call_reviews WHERE id=a.review_id AND profile_id=_profile AND status='done') THEN RAISE EXCEPTION 'Wait for Call Coach to finish before selecting this attempt'; END IF;
 SELECT * INTO v_app FROM public.applicants WHERE portal_profile_id=_profile ORDER BY created_at DESC LIMIT 1;
 IF FOUND AND v_app.onboarding_completed_at IS NULL AND v_app.training_unlocked_at IS NULL THEN RAISE EXCEPTION 'Training is still locked'; END IF;
 IF d.is_release AND v_app.release_status='failed' THEN RAISE EXCEPTION 'Your release evaluation is closed'; END IF;
 SELECT * INTO q FROM public.training_day_quizzes WHERE day_id=d.id AND is_published=true;
 IF FOUND AND NOT d.is_release AND NOT EXISTS(SELECT 1 FROM public.training_quiz_attempts WHERE profile_id=_profile AND day_id=d.id AND revision=q.revision AND passed=true) THEN RAISE EXCEPTION 'Pass the daily knowledge check at 80 percent'; END IF;
 IF EXISTS(SELECT 1 FROM public.training_progress WHERE profile_id=_profile AND day_id=d.id AND approved_at IS NOT NULL) THEN RAISE EXCEPTION 'Training day already approved'; END IF;
 IF _replace IS NOT NULL THEN
  UPDATE public.training_submissions SET status='replaced' WHERE id=_replace AND profile_id=_profile AND day_id=d.id AND status='submitted';
  IF NOT FOUND THEN RAISE EXCEPTION 'That homework version is no longer waiting for review'; END IF;
  UPDATE public.training_roleplay_attempts SET submission_id=NULL WHERE profile_id=_profile AND submission_id=_replace;
 END IF;
 INSERT INTO public.training_submissions(profile_id,day_id,review_id,note) VALUES(_profile,d.id,a.review_id,_note) RETURNING id INTO v_sub;
 UPDATE public.training_roleplay_attempts SET submission_id=v_sub WHERE id=a.id;
 UPDATE public.call_reviews SET source='homework',title=coalesce(d.day_label,'')||' '||d.title WHERE id=a.review_id;
 RETURN jsonb_build_object('id',v_sub,'existing',false);
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_training_roleplay_versions(uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_training_roleplay_versions(uuid,uuid,text,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.submit_training_roleplay(_attempt uuid,_profile uuid,_note text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.submit_training_roleplay_versions(_attempt,_profile,_note,NULL); $$;
REVOKE EXECUTE ON FUNCTION public.submit_training_roleplay(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_training_roleplay(uuid,uuid,text) TO service_role;