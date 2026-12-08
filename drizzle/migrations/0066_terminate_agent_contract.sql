CREATE OR REPLACE FUNCTION public.set_contract_status(_contract uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _pid uuid;
  _uid uuid := auth.uid();
BEGIN
  IF _status NOT IN ('pending', 'appointed', 'released', 'terminated') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;
  SELECT profile_id INTO _pid FROM public.agent_contracts WHERE id = _contract;
  IF _pid IS NULL THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;
  IF NOT public.can_manage_contracting(_uid, _pid) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.agent_contracts
  SET status = _status,
      updated_at = now(),
      appointed_at = CASE WHEN _status = 'appointed' THEN coalesce(appointed_at, now()) ELSE appointed_at END
  WHERE id = _contract;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_contract_status(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_contract_status(uuid, text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.remove_agent_contract(uuid) FROM public, anon, authenticated, service_role;
COMMENT ON FUNCTION public.remove_agent_contract(uuid) IS 'DEPRECATED: permanent contract removal replaced by terminated status; execution revoked.';