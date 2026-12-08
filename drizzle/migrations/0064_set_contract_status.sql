UPDATE public.agent_contracts SET status = 'appointed', appointed_at = coalesce(appointed_at, now()) WHERE status = 'active';
CREATE OR REPLACE FUNCTION public.set_contract_status(_contract uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pid uuid; _uid uuid := auth.uid();
BEGIN
  IF _status NOT IN ('pending','appointed','released') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  SELECT profile_id INTO _pid FROM public.agent_contracts WHERE id = _contract;
  IF _pid IS NULL THEN RAISE EXCEPTION 'Contract not found'; END IF;
  IF NOT (public.is_admin(_uid) OR (
      EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _uid AND r.role IN ('leader','manager'))
      AND _pid IN (SELECT d.id FROM public.descendant_ids(_uid) d(id)))) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.agent_contracts SET status = _status, updated_at = now(),
    appointed_at = CASE WHEN _status = 'appointed' THEN coalesce(appointed_at, now()) ELSE appointed_at END
  WHERE id = _contract;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_contract_status(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_contract_status(uuid, text) TO authenticated, service_role;