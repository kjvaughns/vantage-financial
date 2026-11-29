ALTER TABLE public.interview_calendars ADD COLUMN audience text NOT NULL DEFAULT 'both' CHECK (audience IN ('both','licensed','unlicensed'));
DROP INDEX IF EXISTS public.interview_calendars_active_owner;
CREATE UNIQUE INDEX interview_calendars_active_owner_audience ON public.interview_calendars(owner_id, audience) WHERE enabled AND purpose = 'interview';
CREATE OR REPLACE FUNCTION public.replace_interview_calendars(_owner uuid, _events jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext(_owner::text));
 UPDATE public.interview_calendars SET enabled=false WHERE owner_id=_owner AND enabled AND purpose='interview';
 FOR e IN SELECT * FROM jsonb_array_elements(_events) LOOP
  INSERT INTO public.interview_calendars(owner_id,username,event_slug,event_type_id,timezone,encrypted_api_key,interview_format,audience)
  VALUES(_owner,e->>'username',e->>'slug',(e->>'event_id')::integer,e->>'timezone',e->>'encrypted_key',e->>'format',e->>'audience');
 END LOOP;
END; $$;
REVOKE ALL ON FUNCTION public.replace_interview_calendars(uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.replace_interview_calendars(uuid,jsonb) TO service_role;