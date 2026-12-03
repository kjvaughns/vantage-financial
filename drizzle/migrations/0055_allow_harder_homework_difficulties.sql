CREATE OR REPLACE FUNCTION public.training_homework_difficulty_allowed(_difficulty text, _minimum text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT coalesce(array_position(ARRAY['beginner','intermediate','advanced']::text[],_difficulty) >= array_position(ARRAY['beginner','intermediate','advanced']::text[],_minimum),false) $$;
REVOKE EXECUTE ON FUNCTION public.training_homework_difficulty_allowed(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.training_homework_difficulty_allowed(text,text) TO service_role;
DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.submit_training_roleplay_versions(uuid,uuid,text,uuid)'::regprocedure) INTO definition;
 IF position('IF a.difficulty <> required THEN' IN definition)=0 THEN RAISE EXCEPTION 'Expected homework difficulty guard not found'; END IF;
 definition := replace(definition,'IF a.difficulty <> required THEN','IF NOT public.training_homework_difficulty_allowed(a.difficulty,required) THEN');
 definition := replace(definition,'This day requires % difficulty; this recording is %. Start a new call at the required difficulty.','This day requires at least % difficulty; this recording is %. Start a new call at an allowed difficulty.');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.guard_advanced_homework()'::regprocedure) INTO definition;
 IF position('a.difficulty=required' IN definition)=0 THEN RAISE EXCEPTION 'Expected homework insert guard not found'; END IF;
 definition := replace(definition,'a.difficulty=required','public.training_homework_difficulty_allowed(a.difficulty,required)');
 definition := replace(definition,'This day requires a completed % recording from this training day with finished Call Coach analysis. On-demand practice and external uploads cannot count.','This day requires a completed recording at % difficulty or higher from this training day with finished Call Coach analysis. On-demand practice and external uploads cannot count.');
 EXECUTE definition;
END;
$migration$;
REVOKE EXECUTE ON FUNCTION public.submit_training_roleplay_versions(uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_training_roleplay_versions(uuid,uuid,text,uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.guard_advanced_homework() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_advanced_homework() TO service_role;