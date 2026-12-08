CREATE OR REPLACE FUNCTION public.company_leaderboard_positions(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  RETURN (
    SELECT coalesce(jsonb_agg(to_jsonb(board) || jsonb_build_object('position_key', coalesce(p.position_key, 'agent')) ORDER BY board.total DESC NULLS LAST, board.full_name), '[]'::jsonb)
    FROM public.company_leaderboard(payload) board
    JOIN public.profiles p ON p.id = board.profile_id
  );
END;
$$;
REVOKE ALL ON FUNCTION public.company_leaderboard_positions(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_leaderboard_positions(jsonb) TO authenticated, service_role;