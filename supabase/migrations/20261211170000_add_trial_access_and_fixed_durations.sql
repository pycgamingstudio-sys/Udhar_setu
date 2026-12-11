create table if not exists public.user_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null
);
alter table public.user_trials enable row level security;
revoke all on public.user_trials from anon, authenticated;
grant select on public.user_trials to authenticated;
drop policy if exists "Users can read their own trial" on public.user_trials;
create policy "Users can read their own trial" on public.user_trials
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.start_udhar_setu_trial()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.user_trials(user_id, started_at, ends_at)
  values(new.id, now(), now() + interval '3 days')
  on conflict(user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_start_udhar_trial on auth.users;
create trigger on_auth_user_created_start_udhar_trial
  after insert on auth.users
  for each row execute function public.start_udhar_setu_trial();

insert into public.user_trials(user_id, started_at, ends_at)
select u.id, now(), now() + interval '3 days'
from auth.users u
where not exists (select 1 from public.user_trials t where t.user_id=u.id)
  and not exists (select 1 from public.user_subscriptions s where s.user_id=u.id and s.status='active' and s.current_period_end > now());

create or replace function public.udhar_setu_has_access(p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.user_subscriptions s
    where s.user_id=p_user_id and s.status='active' and s.current_period_end > now()
  ) or exists (
    select 1 from public.user_trials t
    where t.user_id=p_user_id and t.ends_at > now()
  );
$$;
revoke all on function public.udhar_setu_has_access(uuid) from public, anon;
grant execute on function public.udhar_setu_has_access(uuid) to authenticated, service_role;

drop policy if exists "Users can read their own Udhar Setu data" on public.user_app_data;
drop policy if exists "Users can insert their own Udhar Setu data" on public.user_app_data;
drop policy if exists "Users can update their own Udhar Setu data" on public.user_app_data;
create policy "Users can read own data while access is active" on public.user_app_data
  for select to authenticated using ((select auth.uid()) = user_id and public.udhar_setu_has_access((select auth.uid())));
create policy "Users can insert own data while access is active" on public.user_app_data
  for insert to authenticated with check ((select auth.uid()) = user_id and public.udhar_setu_has_access((select auth.uid())));
create policy "Users can update own data while access is active" on public.user_app_data
  for update to authenticated using ((select auth.uid()) = user_id and public.udhar_setu_has_access((select auth.uid())))
  with check ((select auth.uid()) = user_id and public.udhar_setu_has_access((select auth.uid())));

create or replace function public.complete_cashfree_order(p_order_id text, p_cf_payment_id text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
  v_order public.cashfree_orders%rowtype;
  v_period_start timestamptz;
  v_period_end timestamptz;
begin
  select * into v_order from public.cashfree_orders where order_id=p_order_id for update;
  if not found then raise exception 'Cashfree order not found'; end if;
  if v_order.status='PAID' then return jsonb_build_object('status','already_paid'); end if;
  update public.cashfree_orders set status='PAID',cf_order_status='PAID',cf_payment_id=p_cf_payment_id,updated_at=now() where order_id=p_order_id;
  select current_period_end into v_period_start from public.user_subscriptions where user_id=v_order.user_id for update;
  if not found then v_period_start:=now(); else v_period_start:=greatest(now(),v_period_start); end if;
  if v_order.plan='monthly' then v_period_end:=v_period_start+interval '30 days'; else v_period_end:=v_period_start+interval '365 days'; end if;
  insert into public.user_subscriptions(user_id,plan,status,current_period_start,current_period_end,cashfree_order_id,updated_at)
  values(v_order.user_id,v_order.plan,'active',v_period_start,v_period_end,p_order_id,now())
  on conflict(user_id) do update set plan=excluded.plan,status='active',current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,cashfree_order_id=excluded.cashfree_order_id,updated_at=now();
  return jsonb_build_object('status','paid','plan',v_order.plan,'current_period_end',v_period_end);
end;
$$;
revoke all on function public.complete_cashfree_order(text,text) from public,anon,authenticated;
grant execute on function public.complete_cashfree_order(text,text) to service_role;
