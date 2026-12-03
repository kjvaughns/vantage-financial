CREATE OR REPLACE FUNCTION public.training_homework_difficulty(_day_label text, _slug text, _is_release boolean) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN _is_release THEN 'advanced' WHEN lower(coalesce(_day_label,'') || ' ' || coalesce(_slug,'')) ~ '\mmonday\M' THEN 'beginner' ELSE 'intermediate' END $$;
REVOKE EXECUTE ON FUNCTION public.training_homework_difficulty(text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.training_homework_difficulty(text,text,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.submit_training_roleplay_versions(_attempt uuid,_profile uuid,_note text,_replace uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.training_roleplay_attempts; d public.training_days; v_sub uuid; v_app public.applicants; q public.training_day_quizzes; required text;
BEGIN
 SELECT * INTO a FROM public.training_roleplay_attempts WHERE id=_attempt AND profile_id=_profile FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Practice attempt not found'; END IF;
 IF a.practice_only THEN RAISE EXCEPTION 'On-demand practice does not count as homework. Start a recording inside the training day.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_profile::text || ':' || a.day_id::text, 0));
 IF a.submission_id IS NOT NULL THEN RETURN jsonb_build_object('id',a.submission_id,'existing',true); END IF;
 SELECT * INTO d FROM public.training_days WHERE id=a.day_id AND is_published=true FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Training day unavailable'; END IF;
 IF a.status<>'ready' OR a.media_path IS NULL OR a.review_id IS NULL THEN RAISE EXCEPTION 'Complete the call and save its recording before submitting'; END IF;
 required := public.training_homework_difficulty(d.day_label,d.slug,d.is_release);
 IF a.difficulty <> required THEN RAISE EXCEPTION 'This day requires % difficulty; this recording is %. Start a new call at the required difficulty.',initcap(required),a.difficulty; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.call_reviews WHERE id=a.review_id AND profile_id=_profile AND status='done') THEN RAISE EXCEPTION 'Wait for Call Coach analysis to finish before submitting this recording'; END IF;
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
CREATE OR REPLACE FUNCTION public.guard_advanced_homework() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.training_days; required text;
BEGIN
 SELECT * INTO d FROM public.training_days WHERE id=NEW.day_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Training day unavailable'; END IF;
 required := public.training_homework_difficulty(d.day_label,d.slug,d.is_release);
 IF NOT EXISTS (SELECT 1 FROM public.training_roleplay_attempts a JOIN public.call_reviews r ON r.id=a.review_id AND r.profile_id=a.profile_id AND r.status='done' WHERE a.review_id=NEW.review_id AND a.profile_id=NEW.profile_id AND a.day_id=NEW.day_id AND NOT a.practice_only AND a.difficulty=required AND a.status='ready' AND a.media_path IS NOT NULL) THEN
  RAISE EXCEPTION 'This day requires a completed % recording from this training day with finished Call Coach analysis. On-demand practice and external uploads cannot count.',initcap(required);
 END IF;
 RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.guard_advanced_homework() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_advanced_homework() TO service_role;