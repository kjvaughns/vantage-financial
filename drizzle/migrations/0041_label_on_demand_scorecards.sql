CREATE OR REPLACE FUNCTION public.finalize_training_roleplay(_attempt uuid,_profile uuid,_path text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.training_roleplay_attempts; d public.training_days;
BEGIN
 SELECT * INTO a FROM public.training_roleplay_attempts WHERE id=_attempt AND profile_id=_profile FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Practice attempt not found'; END IF;
 IF a.review_id IS NOT NULL THEN RETURN a.review_id; END IF;
 IF a.status NOT IN ('ended','interrupted') OR a.session_id IS NULL THEN RAISE EXCEPTION 'End the connected call before saving'; END IF;
 IF _path NOT IN (_profile::text||'/'||_attempt::text||'.webm',_profile::text||'/'||_attempt::text||'.mp4') THEN RAISE EXCEPTION 'Invalid recording'; END IF;
 IF a.status='interrupted' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.transcript) t WHERE t->>'speaker'='Agent' AND length(trim(t->>'text'))>0) OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(a.transcript) t WHERE t->>'speaker'='Prospect' AND length(trim(t->>'text'))>0) THEN
 UPDATE public.training_roleplay_attempts SET media_path=_path,status='interrupted',error='Incomplete conversation saved for practice only' WHERE id=a.id;
 RETURN NULL;
 END IF;
 SELECT * INTO d FROM public.training_days WHERE id=a.day_id;
 INSERT INTO public.call_reviews(id,profile_id,title,call_type,source,media_path,status) VALUES(a.id,a.profile_id,CASE WHEN a.practice_only THEN 'On-demand practice — '||CASE WHEN a.lead_type='veteran' THEN 'Veteran' ELSE 'Final Expense' END||' · '||a.difficulty ELSE coalesce(d.day_label,'')||' '||d.title||' — AI practice' END,'roleplay','voice_practice',_path,'queued');
 UPDATE public.training_roleplay_attempts SET review_id=a.id,media_path=_path,status='ready',error=NULL WHERE id=a.id;
 RETURN a.id;
END; $$;
REVOKE EXECUTE ON FUNCTION public.finalize_training_roleplay(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_training_roleplay(uuid,uuid,text) TO service_role;