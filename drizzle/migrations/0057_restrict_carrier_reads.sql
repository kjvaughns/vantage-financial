drop policy "signed in read carriers" on public.carriers;
create policy "scoped read carriers" on public.carriers for select to authenticated using ((select public.is_staff((select auth.uid()))) or exists (select 1 from public.agent_contracts ac where ac.carrier_id = carriers.id and ac.profile_id = (select auth.uid())));
drop policy "signed in read level comp" on public.carrier_level_comp;
create policy "staff read level comp" on public.carrier_level_comp for select to authenticated using ((select public.is_staff((select auth.uid()))));