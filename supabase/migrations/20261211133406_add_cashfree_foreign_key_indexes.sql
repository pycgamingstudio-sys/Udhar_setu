create index if not exists cashfree_orders_user_id_idx on public.cashfree_orders(user_id);
create index if not exists user_subscriptions_cashfree_order_id_idx on public.user_subscriptions(cashfree_order_id);
