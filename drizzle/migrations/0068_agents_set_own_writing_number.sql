CREATE OR REPLACE FUNCTION public.set_contract_writing_number(_contract uuid, _writing text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pid uuid; _uid uuid := auth.uid();
BEGIN
  SELECT profile_id INTO _pid FROM public.agent_contracts WHERE id = _contract;
  IF _pid IS NULL THEN RAISE EXCEPTION 'Contract not found'; END IF;
  IF NOT (_pid = _uid OR public.is_admin(_uid) OR (
      EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _uid AND r.role IN ('leader','manager'))
      AND _pid IN (SELECT d.id FROM public.descendant_ids(_uid) d(id)))) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.agent_contracts SET writing_number = NULLIF(btrim(left(_writing, 80)), '') WHERE id = _contract;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_contract_writing_number(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_contract_writing_number(uuid, text) TO authenticated, service_role;