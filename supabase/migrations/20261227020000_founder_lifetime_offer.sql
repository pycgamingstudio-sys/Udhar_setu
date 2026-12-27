-- Existing accounts are deliberately not backfilled.
create table public.founder_offer_counter (
  singleton boolean primary key default true check (singleton),
  allocated integer not null default 0 check (allocated between 0 and 50)
);
insert into public.founder_offer_counter(singleton, allocated) values (true, 0);
create table public.founder_offer_slots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  slot integer not null unique check (slot between 1 and 50)
);
alter table public.founder_offer_counter enable row level security;
alter table public.founder_offer_slots enable row level security;
revoke all on public.founder_offer_counter, public.founder_offer_slots from anon, authenticated;
grant select on public.founder_offer_slots to authenticated;
create policy "Read own founder slot" on public.founder_offer_slots
  for select to authenticated using ((select auth.uid()) = user_id);

create function public.reserve_founder_slot() returns trigger
language plpgsql security definer set search_path=public as $$
declare n integer;
begin
  if new.raw_app_meta_data->>'provider' = 'google' then
    update public.founder_offer_counter set allocated=allocated+1
      where singleton and allocated<50 returning allocated into n;
    if found then
      insert into public.founder_offer_slots(user_id,slot) values(new.id,n);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.reserve_founder_slot() from public, anon, authenticated;
create trigger reserve_founder_slot_after_signup after insert on auth.users
  for each row execute function public.reserve_founder_slot();

alter table public.cashfree_orders drop constraint cashfree_orders_plan_check;
alter table public.cashfree_orders add constraint cashfree_orders_plan_check
  check (plan in ('monthly','yearly','lifetime'));
alter table public.cashfree_orders drop constraint cashfree_orders_plan_amount_currency_check;
alter table public.cashfree_orders add constraint cashfree_orders_plan_amount_currency_check
  check ((plan='monthly' and amount=300 and currency='INR') or
    (plan in ('yearly','lifetime') and amount=3000 and currency='INR'));
alter table public.user_subscriptions drop constraint user_subscriptions_plan_check;
alter table public.user_subscriptions add constraint user_subscriptions_plan_check
  check (plan in ('monthly','yearly','lifetime'));

create or replace function public.complete_cashfree_order(p_order_id text, p_cf_payment_id text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare
  v_order public.cashfree_orders%rowtype;
  v_start timestamptz;
  v_end timestamptz;
begin
  select * into v_order from public.cashfree_orders where order_id=p_order_id for update;
  if not found then raise exception 'Cashfree order not found'; end if;
  if v_order.status='PAID' then return jsonb_build_object('status','already_paid'); end if;
  if nullif(p_cf_payment_id,'') is null then raise exception 'Payment ID required'; end if;
  if v_order.plan='lifetime' and not exists (
    select 1 from public.founder_offer_slots f join public.user_trials t on t.user_id=f.user_id
    where f.user_id=v_order.user_id and t.ends_at<=now()
  ) then raise exception 'Not eligible for lifetime offer'; end if;
  select current_period_end into v_start from public.user_subscriptions where user_id=v_order.user_id for update;
  if not found then v_start:=now(); else v_start:=greatest(now(),v_start); end if;
  if v_order.plan='lifetime' then v_start:=now(); v_end:='9999-12-31 00:00:00+00';
  elsif v_order.plan='monthly' then v_end:=v_start+interval '30 days';
  else v_end:=v_start+interval '365 days'; end if;
  update public.cashfree_orders set status='PAID',cf_order_status='PAID',cf_payment_id=p_cf_payment_id,updated_at=now() where order_id=p_order_id;
  insert into public.user_subscriptions(user_id,plan,status,current_period_start,current_period_end,cashfree_order_id,updated_at)
  values(v_order.user_id,v_order.plan,'active',v_start,v_end,p_order_id,now())
  on conflict(user_id) do update set plan=excluded.plan,status='active',current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,cashfree_order_id=excluded.cashfree_order_id,updated_at=now();
  return jsonb_build_object('status','paid','plan',v_order.plan,'current_period_end',v_end);
end;
$$;
revoke all on function public.complete_cashfree_order(text,text) from public,anon,authenticated;
grant execute on function public.complete_cashfree_order(text,text) to service_role;
