CREATE TYPE public.contracting_stage AS ENUM ('action_required','submitted','processing','approved','completed');
CREATE TYPE public.contracting_request_type AS ENUM ('new_appointment','comp_change','release','transfer','other');

CREATE TABLE public.carriers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  contract_level_pct numeric(6,2),
  status text NOT NULL DEFAULT 'active',
  advance_structure text,
  carrier_debt numeric(12,2) NOT NULL DEFAULT 0,
  contacts jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.agency_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.carrier_level_comp (
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  agency_level_id uuid NOT NULL REFERENCES public.agency_levels(id) ON DELETE CASCADE,
  comp_pct numeric(6,2) NOT NULL,
  PRIMARY KEY (carrier_id, agency_level_id)
);
CREATE INDEX carrier_level_comp_level_idx ON public.carrier_level_comp(agency_level_id);
CREATE TABLE public.agent_levels (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  agency_level_id uuid REFERENCES public.agency_levels(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_levels_level_idx ON public.agent_levels(agency_level_id);
CREATE TABLE public.agent_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  comp_pct numeric(6,2),
  writing_number text,
  appointed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (profile_id, carrier_id)
);
CREATE INDEX agent_contracts_carrier_idx ON public.agent_contracts(carrier_id);
CREATE TABLE public.contracting_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.contracting_request_type NOT NULL,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  carrier_id uuid REFERENCES public.carriers(id) ON DELETE SET NULL,
  stage public.contracting_stage NOT NULL DEFAULT 'action_required',
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_at timestamptz,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contracting_requests_profile_idx ON public.contracting_requests(profile_id, created_at DESC);
CREATE INDEX contracting_requests_carrier_idx ON public.contracting_requests(carrier_id);
CREATE INDEX contracting_requests_assignee_idx ON public.contracting_requests(assignee_id);
CREATE INDEX contracting_requests_stage_idx ON public.contracting_requests(stage);
CREATE TABLE public.contracting_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.contracting_requests(id) ON DELETE CASCADE,
  from_stage public.contracting_stage,
  to_stage public.contracting_stage,
  note text,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contracting_request_events_request_idx ON public.contracting_request_events(request_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.carriers, public.agency_levels, public.carrier_level_comp TO authenticated;
GRANT SELECT ON public.agent_levels, public.agent_contracts, public.contracting_requests, public.contracting_request_events TO authenticated;
GRANT ALL ON public.carriers, public.agency_levels, public.carrier_level_comp, public.agent_levels, public.agent_contracts, public.contracting_requests, public.contracting_request_events TO service_role;

ALTER TABLE public.carriers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrier_level_comp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracting_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracting_request_events ENABLE ROW LEVEL SECURITY;

-- Carriers: readable by any signed-in user (names/levels are not sensitive within the agency); admins write.
CREATE POLICY "signed in read carriers" ON public.carriers FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert carriers" ON public.carriers FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins update carriers" ON public.carriers FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins delete carriers" ON public.carriers FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE POLICY "signed in read levels" ON public.agency_levels FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert levels" ON public.agency_levels FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins update levels" ON public.agency_levels FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins delete levels" ON public.agency_levels FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE POLICY "signed in read level comp" ON public.carrier_level_comp FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert level comp" ON public.carrier_level_comp FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins update level comp" ON public.carrier_level_comp FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "admins delete level comp" ON public.carrier_level_comp FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));

CREATE POLICY "scoped read agent levels" ON public.agent_levels FOR SELECT TO authenticated USING (
  profile_id = (select auth.uid()) OR (select public.is_admin((select auth.uid())))
  OR profile_id IN (select d.id from public.descendant_ids((select auth.uid())) d));
CREATE POLICY "scoped read agent contracts" ON public.agent_contracts FOR SELECT TO authenticated USING (
  profile_id = (select auth.uid()) OR (select public.is_admin((select auth.uid())))
  OR profile_id IN (select d.id from public.descendant_ids((select auth.uid())) d));
CREATE POLICY "scoped read contracting requests" ON public.contracting_requests FOR SELECT TO authenticated USING (
  profile_id = (select auth.uid()) OR assignee_id = (select auth.uid()) OR (select public.is_admin((select auth.uid())))
  OR profile_id IN (select d.id from public.descendant_ids((select auth.uid())) d));
CREATE POLICY "scoped read contracting events" ON public.contracting_request_events FOR SELECT TO authenticated USING (
  request_id IN (select r.id from public.contracting_requests r));

-- Can the caller manage contracting for this agent? Admins, or a leader/manager the agent reports up to.
CREATE OR REPLACE FUNCTION public.can_manage_contracting(_uid uuid, _profile uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_admin(_uid) OR (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('leader','manager'))
    AND public.is_descendant(_uid, _profile));
$$;

CREATE OR REPLACE FUNCTION public.create_contracting_request(_type public.contracting_request_type, _profile uuid, _carrier uuid, _note text, _payload jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _profile <> _uid AND NOT public.can_manage_contracting(_uid, _profile) THEN
    RAISE EXCEPTION 'You can only open requests for yourself or agents in your organization';
  END IF;
  IF _type IN ('new_appointment','comp_change','release') AND _carrier IS NULL THEN
    RAISE EXCEPTION 'Choose a carrier for this request';
  END IF;
  INSERT INTO public.contracting_requests(type, profile_id, carrier_id, note, payload, created_by)
  VALUES (_type, _profile, _carrier, NULLIF(btrim(_note),''), COALESCE(_payload,'{}'::jsonb), _uid) RETURNING id INTO _id;
  INSERT INTO public.contracting_request_events(request_id, to_stage, note, actor_id) VALUES (_id, 'action_required', 'Request opened', _uid);
  IF _type = 'new_appointment' THEN
    INSERT INTO public.agent_contracts(profile_id, carrier_id, status) VALUES (_profile, _carrier, 'pending')
    ON CONFLICT (profile_id, carrier_id) DO NOTHING;
  END IF;
  RETURN _id;
END; $$;

CREATE OR REPLACE FUNCTION public.advance_contracting_request(_id uuid, _stage public.contracting_stage, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); r public.contracting_requests; _comp numeric;
BEGIN
  SELECT * INTO r FROM public.contracting_requests WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF _uid IS NULL OR NOT public.can_manage_contracting(_uid, r.profile_id) THEN
    RAISE EXCEPTION 'Only the agent''s upline or an admin can move this request';
  END IF;
  IF r.stage = 'completed' THEN RAISE EXCEPTION 'This request is already completed'; END IF;
  IF _stage = r.stage THEN RAISE EXCEPTION 'The request is already in that stage'; END IF;
  UPDATE public.contracting_requests SET stage = _stage, updated_at = now() WHERE id = _id;
  INSERT INTO public.contracting_request_events(request_id, from_stage, to_stage, note, actor_id)
  VALUES (_id, r.stage, _stage, NULLIF(btrim(_note),''), _uid);
  IF _stage = 'completed' AND r.carrier_id IS NOT NULL THEN
    _comp := NULLIF(r.payload->>'comp_pct','')::numeric;
    IF r.type = 'new_appointment' THEN
      INSERT INTO public.agent_contracts(profile_id, carrier_id, status, comp_pct, writing_number, appointed_at)
      VALUES (r.profile_id, r.carrier_id, 'appointed', _comp, NULLIF(r.payload->>'writing_number',''), now())
      ON CONFLICT (profile_id, carrier_id) DO UPDATE SET status = 'appointed',
        comp_pct = COALESCE(EXCLUDED.comp_pct, agent_contracts.comp_pct),
        writing_number = COALESCE(EXCLUDED.writing_number, agent_contracts.writing_number),
        appointed_at = COALESCE(agent_contracts.appointed_at, now()), updated_at = now();
    ELSIF r.type = 'comp_change' AND _comp IS NOT NULL THEN
      UPDATE public.agent_contracts SET comp_pct = _comp, updated_at = now() WHERE profile_id = r.profile_id AND carrier_id = r.carrier_id;
    ELSIF r.type = 'release' THEN
      UPDATE public.agent_contracts SET status = 'released', updated_at = now() WHERE profile_id = r.profile_id AND carrier_id = r.carrier_id;
    END IF;
  END IF;
END; $$;

-- Level changes never change comp directly: they open one comp-change request per active contract.
CREATE OR REPLACE FUNCTION public.set_agent_level(_profile uuid, _level uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); c record; _n int := 0; _rid uuid; _old uuid; _target numeric;
BEGIN
  IF _uid IS NULL OR NOT public.can_manage_contracting(_uid, _profile) THEN
    RAISE EXCEPTION 'Only the agent''s upline or an admin can change their level';
  END IF;
  SELECT agency_level_id INTO _old FROM public.agent_levels WHERE profile_id = _profile;
  IF _old IS NOT DISTINCT FROM _level THEN RETURN 0; END IF;
  INSERT INTO public.agent_levels(profile_id, agency_level_id) VALUES (_profile, _level)
  ON CONFLICT (profile_id) DO UPDATE SET agency_level_id = EXCLUDED.agency_level_id, updated_at = now();
  FOR c IN SELECT * FROM public.agent_contracts WHERE profile_id = _profile AND status = 'appointed' LOOP
    SELECT comp_pct INTO _target FROM public.carrier_level_comp WHERE carrier_id = c.carrier_id AND agency_level_id = _level;
    INSERT INTO public.contracting_requests(type, profile_id, carrier_id, payload, note, created_by)
    VALUES ('comp_change', _profile, c.carrier_id,
      jsonb_build_object('comp_pct', _target, 'previous_comp_pct', c.comp_pct, 'agency_level_id', _level),
      'Level change', _uid) RETURNING id INTO _rid;
    INSERT INTO public.contracting_request_events(request_id, to_stage, note, actor_id) VALUES (_rid, 'action_required', 'Opened by level change', _uid);
    _n := _n + 1;
  END LOOP;
  RETURN _n;
END; $$;

REVOKE EXECUTE ON FUNCTION public.can_manage_contracting(uuid, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.create_contracting_request(public.contracting_request_type, uuid, uuid, text, jsonb) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.advance_contracting_request(uuid, public.contracting_stage, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.set_agent_level(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_contracting(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_contracting_request(public.contracting_request_type, uuid, uuid, text, jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.advance_contracting_request(uuid, public.contracting_stage, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_agent_level(uuid, uuid) TO authenticated, service_role;