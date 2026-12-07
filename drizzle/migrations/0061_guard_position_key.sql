CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin')
     OR public.has_role(auth.uid(), 'super_admin') THEN
    RETURN NEW;
  END IF;
  NEW.can_manage_resources := OLD.can_manage_resources;
  NEW.can_invite_agents    := OLD.can_invite_agents;
  NEW.can_invite_leaders   := OLD.can_invite_leaders;
  NEW.can_receive_applicants := OLD.can_receive_applicants;
  NEW.can_schedule_licensed  := OLD.can_schedule_licensed;
  NEW.licensed  := OLD.licensed;
  NEW.is_active := OLD.is_active;
  NEW.parent_user_id := OLD.parent_user_id;
  NEW.team_id := OLD.team_id;
  NEW.position_key := OLD.position_key;
  RETURN NEW;
END;
$$;