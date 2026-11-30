CREATE OR REPLACE FUNCTION public.submit_training_roleplay(_attempt uuid,_profile uuid,_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.training_roleplay_attempts; d public.training_days; v_sub uuid; v_app public.applicants; q public.training_day_quizzes;
BEGIN
 SELECT * INTO a FROM public.training_roleplay_attempts WHERE id=_attempt AND profile_id=_profile FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Practice attempt not found'; END IF;
 IF a.submission_id IS NOT NULL THEN RETURN jsonb_build_object('id',a.submission_id,'existing',true); END IF;
 SELECT * INTO d FROM public.training_days WHERE id=a.day_id AND is_published=true FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Training day unavailable'; END IF;
 IF a.status<>'ready' OR a.media_path IS NULL OR a.review_id IS NULL THEN RAISE EXCEPTION 'Save the recording before submitting'; END IF;
 IF a.difficulty<>'intermediate' THEN RAISE EXCEPTION 'Official homework uses Intermediate difficulty'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.call_reviews WHERE id=a.review_id AND profile_id=_profile AND status='done') THEN RAISE EXCEPTION 'Wait for Call Coach to finish before selecting this attempt'; END IF;
 SELECT * INTO v_app FROM public.applicants WHERE portal_profile_id=_profile ORDER BY created_at DESC LIMIT 1;
 IF FOUND AND v_app.onboarding_completed_at IS NULL AND v_app.training_unlocked_at IS NULL THEN RAISE EXCEPTION 'Training is still locked'; END IF;
 SELECT * INTO q FROM public.training_day_quizzes WHERE day_id=d.id AND is_published=true;
 IF FOUND AND NOT d.is_release AND NOT EXISTS(SELECT 1 FROM public.training_quiz_attempts WHERE profile_id=_profile AND day_id=d.id AND revision=q.revision AND passed=true) THEN RAISE EXCEPTION 'Pass the daily knowledge check at 80 percent'; END IF;
 IF EXISTS(SELECT 1 FROM public.training_progress WHERE profile_id=_profile AND day_id=d.id AND approved_at IS NOT NULL) THEN RAISE EXCEPTION 'Training day already approved'; END IF;
 UPDATE public.training_roleplay_attempts SET submission_id=NULL WHERE submission_id IN (SELECT id FROM public.training_submissions WHERE profile_id=_profile AND day_id=d.id AND status='submitted');
 UPDATE public.training_submissions SET status='replaced' WHERE profile_id=_profile AND day_id=d.id AND status='submitted';
 INSERT INTO public.training_submissions(profile_id,day_id,review_id,note) VALUES(_profile,d.id,a.review_id,_note) RETURNING id INTO v_sub;
 UPDATE public.training_roleplay_attempts SET submission_id=v_sub WHERE id=a.id;
 UPDATE public.call_reviews SET source='homework',title=coalesce(d.day_label,'')||' '||d.title WHERE id=a.review_id;
 RETURN jsonb_build_object('id',v_sub,'existing',false);
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_training_roleplay(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_training_roleplay(uuid,uuid,text) TO service_role;