CREATE TABLE public.training_roleplay_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 profile_id uuid NOT NULL,
 day_id uuid NOT NULL REFERENCES public.training_days(id) ON DELETE CASCADE,
 lead_type text NOT NULL CHECK(lead_type IN ('veteran','final_expense')),
 difficulty text NOT NULL CHECK(difficulty IN ('beginner','intermediate','advanced')),
 coverage text NOT NULL CHECK(coverage IN ('with','without')),
 status text NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','live','ended','interrupted','ready','failed')),
 session_id text,
 run_id uuid,
 media_path text,
 transcript jsonb NOT NULL DEFAULT '[]'::jsonb,
 duration_seconds numeric NOT NULL DEFAULT 0,
 error text,
 review_id uuid REFERENCES public.call_reviews(id),
 submission_id uuid REFERENCES public.training_submissions(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 ended_at timestamptz
);
GRANT SELECT ON public.training_roleplay_attempts TO authenticated;
GRANT ALL ON public.training_roleplay_attempts TO service_role;
ALTER TABLE public.training_roleplay_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY roleplay_attempt_read ON public.training_roleplay_attempts FOR SELECT TO authenticated USING (profile_id=(select auth.uid()) OR (select public.is_training_reviewer((select auth.uid()))) OR public.can_access_user((select auth.uid()),profile_id));
CREATE INDEX roleplay_attempt_profile_day_idx ON public.training_roleplay_attempts(profile_id,day_id,created_at DESC);
CREATE INDEX roleplay_attempt_day_idx ON public.training_roleplay_attempts(day_id);
CREATE INDEX roleplay_attempt_review_idx ON public.training_roleplay_attempts(review_id);
CREATE INDEX roleplay_attempt_submission_idx ON public.training_roleplay_attempts(submission_id);
CREATE TABLE public.training_voice_tickets (
 attempt_id uuid PRIMARY KEY REFERENCES public.training_roleplay_attempts(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 persona jsonb NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '2 minutes'),
 consumed_at timestamptz
);
GRANT ALL ON public.training_voice_tickets TO service_role;
ALTER TABLE public.training_voice_tickets ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.claim_training_voice_ticket(_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;
BEGIN
 UPDATE public.training_voice_tickets SET consumed_at=now() WHERE token_hash=_hash AND consumed_at IS NULL AND expires_at>now() RETURNING attempt_id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE EXECUTE ON FUNCTION public.claim_training_voice_ticket(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_training_voice_ticket(text) TO service_role;

CREATE FUNCTION public.finalize_training_roleplay(_attempt uuid,_profile uuid,_path text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.training_roleplay_attempts; d public.training_days;
BEGIN
 SELECT * INTO a FROM public.training_roleplay_attempts WHERE id=_attempt AND profile_id=_profile FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Practice attempt not found'; END IF;
 IF a.review_id IS NOT NULL THEN RETURN a.review_id; END IF;
 IF a.status NOT IN ('ended','interrupted') OR a.session_id IS NULL THEN RAISE EXCEPTION 'End the connected call before saving'; END IF;
 IF _path NOT IN (_profile::text||'/'||_attempt::text||'.webm',_profile::text||'/'||_attempt::text||'.mp4') THEN RAISE EXCEPTION 'Invalid recording'; END IF;
 SELECT * INTO d FROM public.training_days WHERE id=a.day_id;
 INSERT INTO public.call_reviews(id,profile_id,title,call_type,source,media_path,status) VALUES(a.id,a.profile_id,coalesce(d.day_label,'')||' '||d.title||' — AI practice','roleplay','voice_practice',_path,'queued');
 UPDATE public.training_roleplay_attempts SET review_id=a.id,media_path=_path,status='ready',error=NULL WHERE id=a.id;
 RETURN a.id;
END; $$;
REVOKE EXECUTE ON FUNCTION public.finalize_training_roleplay(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_training_roleplay(uuid,uuid,text) TO service_role;

CREATE FUNCTION public.submit_training_roleplay(_attempt uuid,_profile uuid,_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 IF NOT d.is_release AND EXISTS(SELECT 1 FROM public.training_submissions WHERE profile_id=_profile AND day_id=d.id AND status='submitted') THEN RAISE EXCEPTION 'A submission is already awaiting review'; END IF;
 INSERT INTO public.training_submissions(profile_id,day_id,review_id,note) VALUES(_profile,d.id,a.review_id,_note) RETURNING id INTO v_sub;
 UPDATE public.training_roleplay_attempts SET submission_id=v_sub WHERE id=a.id;
 UPDATE public.call_reviews SET source='homework',title=coalesce(d.day_label,'')||' '||d.title WHERE id=a.review_id;
 RETURN jsonb_build_object('id',v_sub,'existing',false);
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_training_roleplay(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_training_roleplay(uuid,uuid,text) TO service_role;