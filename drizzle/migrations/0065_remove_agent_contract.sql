CREATE OR REPLACE FUNCTION public.remove_agent_contract(_contract uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _pid uuid;
  _uid uuid := auth.uid();
BEGIN
  SELECT profile_id INTO _pid FROM public.agent_contracts WHERE id = _contract;
  IF _pid IS NULL THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;
  IF NOT public.can_manage_contracting(_uid, _pid) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.agent_contracts WHERE id = _contract;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.remove_agent_contract(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.remove_agent_contract(uuid) TO authenticated, service_role;