-- Expiry limits writes, not access to the owner's existing records.
drop policy if exists "Users can read own data while access is active" on public.user_app_data;
create policy "Users can read own data after expiry" on public.user_app_data
  for select to authenticated using ((select auth.uid()) = user_id);
-- Existing insert/update policies continue to require active access.
