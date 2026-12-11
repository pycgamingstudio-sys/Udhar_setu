drop policy if exists "Users can read own data while access is active" on public.user_app_data;
drop policy if exists "Users can insert own data while access is active" on public.user_app_data;
drop policy if exists "Users can update own data while access is active" on public.user_app_data;
drop function if exists public.udhar_setu_has_access(uuid);
create or replace function public.udhar_setu_has_access()
returns boolean language sql stable security definer set search_path=public as $$
  select
    exists (
      select 1 from public.user_subscriptions s
      where s.user_id=(select auth.uid()) and s.status='active' and s.current_period_end > now()
    )
    or exists (
      select 1 from public.user_trials t
      where t.user_id=(select auth.uid()) and t.ends_at > now()
    );
$$;
revoke all on function public.udhar_setu_has_access() from public, anon;
grant execute on function public.udhar_setu_has_access() to authenticated, service_role;
create policy "Users can read own data while access is active" on public.user_app_data
  for select to authenticated using ((select auth.uid()) = user_id and public.udhar_setu_has_access());
create policy "Users can insert own data while access is active" on public.user_app_data
  for insert to authenticated with check ((select auth.uid()) = user_id and public.udhar_setu_has_access());
create policy "Users can update own data while access is active" on public.user_app_data
  for update to authenticated using ((select auth.uid()) = user_id and public.udhar_setu_has_access())
  with check ((select auth.uid()) = user_id and public.udhar_setu_has_access());