create table if not exists public.cashfree_orders (
  order_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('monthly', 'yearly')),
  amount numeric(10,2) not null check (amount in (300.00, 3000.00)),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'CREATED'
    check (status in ('CREATED', 'PENDING', 'PAID', 'FAILED', 'CANCELLED')),
  payment_session_id text,
  cf_order_status text,
  cf_payment_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists cashfree_orders_cf_payment_id_uidx
  on public.cashfree_orders (cf_payment_id)
  where cf_payment_id is not null;

alter table public.cashfree_orders enable row level security;
revoke all on public.cashfree_orders from anon, authenticated;
grant select on public.cashfree_orders to authenticated;

drop policy if exists "Users can read their own Cashfree orders" on public.cashfree_orders;
create policy "Users can read their own Cashfree orders"
  on public.cashfree_orders for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('monthly', 'yearly')),
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  cashfree_order_id text not null references public.cashfree_orders(order_id),
  updated_at timestamptz not null default now()
);

alter table public.user_subscriptions enable row level security;
revoke all on public.user_subscriptions from anon, authenticated;
grant select on public.user_subscriptions to authenticated;

drop policy if exists "Users can read their own subscription" on public.user_subscriptions;
create policy "Users can read their own subscription"
  on public.user_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.complete_cashfree_order(
  p_order_id text,
  p_cf_payment_id text
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order public.cashfree_orders%rowtype;
  v_period_start timestamptz;
  v_period_end timestamptz;
begin
  select * into v_order
  from public.cashfree_orders
  where order_id = p_order_id
  for update;

  if not found then
    raise exception 'Cashfree order not found';
  end if;

  if v_order.status = 'PAID' then
    return jsonb_build_object('status', 'already_paid');
  end if;

  update public.cashfree_orders
  set status = 'PAID',
      cf_order_status = 'PAID',
      cf_payment_id = p_cf_payment_id,
      updated_at = now()
  where order_id = p_order_id;

  select current_period_end into v_period_start
  from public.user_subscriptions
  where user_id = v_order.user_id
  for update;

  if not found then
    v_period_start := now();
  else
    v_period_start := greatest(now(), v_period_start);
  end if;

  if v_order.plan = 'monthly' then
    v_period_end := v_period_start + interval '1 month';
  else
    v_period_end := v_period_start + interval '1 year';
  end if;

  insert into public.user_subscriptions (
    user_id, plan, status, current_period_start, current_period_end,
    cashfree_order_id, updated_at
  )
  values (
    v_order.user_id, v_order.plan, 'active', v_period_start, v_period_end,
    p_order_id, now()
  )
  on conflict (user_id) do update
  set plan = excluded.plan,
      status = 'active',
      current_period_start = excluded.current_period_start,
      current_period_end = excluded.current_period_end,
      cashfree_order_id = excluded.cashfree_order_id,
      updated_at = now();

  return jsonb_build_object(
    'status', 'paid',
    'plan', v_order.plan,
    'current_period_end', v_period_end
  );
end;
$$;

revoke all on function public.complete_cashfree_order(text, text) from public, anon, authenticated;
grant execute on function public.complete_cashfree_order(text, text) to service_role;
