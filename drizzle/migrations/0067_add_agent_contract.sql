CREATE OR REPLACE FUNCTION public.add_agent_contract(_profile uuid, _carrier uuid, _status text, _writing text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _id uuid;
BEGIN
  IF _status NOT IN ('pending','appointed','released','terminated') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.carriers WHERE id = _carrier) THEN RAISE EXCEPTION 'Carrier not found'; END IF;
  IF NOT (public.is_admin(_uid) OR (
      EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _uid AND r.role IN ('leader','manager'))
      AND _profile IN (SELECT d.id FROM public.descendant_ids(_uid) d(id)))) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO _id FROM public.agent_contracts WHERE profile_id = _profile AND carrier_id = _carrier LIMIT 1;
  IF _id IS NULL THEN
    INSERT INTO public.agent_contracts (profile_id, carrier_id, status, writing_number, appointed_at)
    VALUES (_profile, _carrier, _status, NULLIF(btrim(left(coalesce(_writing,''), 80)), ''), CASE WHEN _status = 'appointed' THEN now() END)
    RETURNING id INTO _id;
  ELSE
    UPDATE public.agent_contracts SET status = _status,
      writing_number = coalesce(NULLIF(btrim(left(coalesce(_writing,''), 80)), ''), writing_number), updated_at = now()
    WHERE id = _id;
  END IF;
  RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.add_agent_contract(uuid, uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.add_agent_contract(uuid, uuid, text, text) TO authenticated, service_role;