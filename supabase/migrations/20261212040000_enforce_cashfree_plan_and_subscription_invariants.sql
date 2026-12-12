-- Prevent one Cashfree session or payment order from being attached to multiple records.
create unique index if not exists cashfree_orders_payment_session_id_uidx
  on public.cashfree_orders (payment_session_id)
  where payment_session_id is not null;

create index if not exists cashfree_orders_pending_user_recent_idx
  on public.cashfree_orders (user_id, created_at desc)
  where status = 'PENDING';

create unique index if not exists user_subscriptions_cashfree_order_id_uidx
  on public.user_subscriptions (cashfree_order_id);

drop index if exists public.user_subscriptions_cashfree_order_id_idx;

-- This trigger-only SECURITY DEFINER function must not be callable through the public Data API.
revoke all on function public.start_udhar_setu_trial() from public, anon, authenticated;

-- The access helper only reads the caller's own rows, so it does not need elevated privileges.
alter function public.udhar_setu_has_access() security invoker;

alter table public.cashfree_orders
  add column if not exists environment text not null default 'sandbox';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.cashfree_orders'::regclass
      and conname = 'cashfree_orders_environment_check'
  ) then
    alter table public.cashfree_orders
      add constraint cashfree_orders_environment_check
      check (environment in ('sandbox', 'production'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.cashfree_orders'::regclass
      and conname = 'cashfree_orders_plan_amount_currency_check'
  ) then
    alter table public.cashfree_orders
      add constraint cashfree_orders_plan_amount_currency_check
      check (
        (plan = 'monthly' and amount = 300.00 and currency = 'INR')
        or
        (plan = 'yearly' and amount = 3000.00 and currency = 'INR')
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.cashfree_orders'::regclass
      and conname = 'cashfree_orders_paid_requires_payment_id'
  ) then
    alter table public.cashfree_orders
      add constraint cashfree_orders_paid_requires_payment_id
      check (status <> 'PAID' or nullif(cf_payment_id, '') is not null);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.cashfree_orders'::regclass
      and conname = 'cashfree_orders_pending_requires_session'
  ) then
    alter table public.cashfree_orders
      add constraint cashfree_orders_pending_requires_session
      check (status <> 'PENDING' or nullif(payment_session_id, '') is not null);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_subscriptions'::regclass
      and conname = 'user_subscriptions_valid_period_check'
  ) then
    alter table public.user_subscriptions
      add constraint user_subscriptions_valid_period_check
      check (current_period_end > current_period_start);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_trials'::regclass
      and conname = 'user_trials_valid_period_check'
  ) then
    alter table public.user_trials
      add constraint user_trials_valid_period_check
      check (ends_at > started_at);
  end if;
end
$$;
