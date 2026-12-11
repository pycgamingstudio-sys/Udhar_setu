create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_app_data_data_object check (jsonb_typeof(data) = 'object')
);

alter table public.user_app_data enable row level security;

create policy "Users can read their own Udhar Setu data"
  on public.user_app_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own Udhar Setu data"
  on public.user_app_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own Udhar Setu data"
  on public.user_app_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.user_app_data to authenticated;
revoke all on public.user_app_data from anon;
