-- Allow trusted Cashfree Edge Functions (service_role) to access only
-- the application/payment rows required for order creation and fulfillment.
-- service_role already has BYPASSRLS; explicit table privileges are also required.

grant select on table public.user_app_data to service_role;

grant select, insert, update
on table public.cashfree_orders
to service_role;

grant select, insert, update
on table public.user_subscriptions
to service_role;
