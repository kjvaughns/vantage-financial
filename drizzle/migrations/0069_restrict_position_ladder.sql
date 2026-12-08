-- Caller's own position key, read with definer privileges so the policy below cannot recurse into profiles' own RLS.
create or replace function public.my_position_key()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(position_key, 'agent') from public.profiles where id = auth.uid()
$$;

revoke execute on function public.my_position_key() from public, anon;
grant execute on function public.my_position_key() to authenticated, service_role;

-- Replace the old "any signed-in user reads every row" rule.
drop policy if exists "Signed-in users read positions" on public.positions;

-- Leaders, managers and admins see the whole ladder.
create policy "leaders and admins read all positions"
on public.positions
for select to authenticated
using (
  public.is_admin(auth.uid())
  or public.has_role(auth.uid(), 'manager')
  or public.has_role(auth.uid(), 'leader')
);

-- Everyone else sees only the position they hold.
create policy "agents read their own position"
on public.positions
for select to authenticated
using (key = public.my_position_key());

-- The ladder is not public data.
revoke select on public.positions from anon;