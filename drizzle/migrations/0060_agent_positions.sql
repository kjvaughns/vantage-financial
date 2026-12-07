CREATE TABLE public.positions (
  key text PRIMARY KEY,
  label text NOT NULL,
  short_code text NOT NULL,
  percent_label text,
  rank int NOT NULL,
  grants_team_access boolean NOT NULL DEFAULT false,
  checklist text[] NOT NULL DEFAULT '{}'
);
GRANT SELECT ON public.positions TO authenticated;
GRANT ALL ON public.positions TO service_role;
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read positions" ON public.positions FOR SELECT TO authenticated USING (true);

INSERT INTO public.positions (key,label,short_code,percent_label,rank,grants_team_access,checklist) VALUES
('agent','Agent','AG',NULL,0,false,'{}'),
('sa','Supervising Agent','SA','65%',1,true,ARRAY['$20k/mo personal issued production','At least 2 active downlines','3-month IMO wait completed']),
('sa2','Supervising Agent 2','SA 2','70%',2,true,ARRAY['Promoted an SA','Does not yet meet GA requirements']),
('ga','General Agent','GA','80%',3,true,ARRAY['At least 2 personal downlines','Promoted an SA','$100k/mo total hierarchy issued production']),
('ga2','General Agent 2','GA 2','85%',4,true,ARRAY['Promoted a GA','Does not yet meet MGA requirements']),
('mga','Master General Agent','MGA','90%',5,true,ARRAY['At least 5 directs','Promoted a GA','$250k/mo issued production']),
('vp','Vice President','VP','100%',6,true,ARRAY['Promoted an MGA','$500k/mo issued production']),
('pr','President','PR','110%',7,true,ARRAY['$750k/mo total hierarchy issued production']),
('pa','Partner','PA','120%+',8,true,ARRAY['$1M/mo issued production','HL bumps available after reaching Partner']);

ALTER TABLE public.profiles ADD COLUMN position_key text NOT NULL DEFAULT 'agent' REFERENCES public.positions(key);

CREATE TABLE public.position_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  from_key text,
  to_key text NOT NULL,
  changed_by uuid,
  note text,
  checked jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.position_changes TO authenticated;
GRANT ALL ON public.position_changes TO service_role;
ALTER TABLE public.position_changes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visible to owner and their uplines" ON public.position_changes FOR SELECT TO authenticated
  USING (profile_id = auth.uid() OR public.can_access_user(auth.uid(), profile_id));

UPDATE public.profiles p SET position_key = 'sa'
WHERE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role IN ('leader','manager'));

CREATE OR REPLACE FUNCTION public.set_position(_profile uuid, _position text, _note text, _checked jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _from text; _team boolean;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Only admins can change positions' USING ERRCODE = '42501'; END IF;
  SELECT grants_team_access INTO _team FROM public.positions WHERE key = _position;
  IF _team IS NULL THEN RAISE EXCEPTION 'Unknown position'; END IF;
  SELECT position_key INTO _from FROM public.profiles WHERE id = _profile;
  IF NOT FOUND THEN RAISE EXCEPTION 'Person not found'; END IF;
  IF _from = _position THEN RETURN; END IF;
  UPDATE public.profiles SET position_key = _position WHERE id = _profile;
  INSERT INTO public.position_changes(profile_id, from_key, to_key, changed_by, note, checked)
    VALUES (_profile, _from, _position, auth.uid(), NULLIF(trim(_note),''), COALESCE(_checked,'[]'));
  IF _team THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (_profile, 'leader') ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.user_roles WHERE user_id = _profile AND role = 'leader';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_position(uuid, text, text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_position(uuid, text, text, jsonb) TO authenticated;

COMMENT ON TABLE public.agent_levels IS 'DEPRECATED: levels/comp handled in InsuraCloud; replaced by profiles.position_key';
COMMENT ON TABLE public.agency_levels IS 'DEPRECATED: levels/comp handled in InsuraCloud';
COMMENT ON TABLE public.carrier_level_comp IS 'DEPRECATED: levels/comp handled in InsuraCloud';