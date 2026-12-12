-- Server-side validation for every authenticated ledger snapshot.
create or replace function public.udhar_setu_valid_payment_record(p_payment jsonb)
returns boolean
language plpgsql
stable
set search_path = pg_catalog
as $$
declare
  v_amount numeric;
begin
  if coalesce(jsonb_typeof(p_payment), 'null') <> 'object' then return false; end if;
  if coalesce(jsonb_typeof(p_payment->'id'), 'null') <> 'string' or nullif(btrim(p_payment->>'id'), '') is null then return false; end if;
  if coalesce(jsonb_typeof(p_payment->'amount'), 'null') <> 'number' then return false; end if;
  v_amount := (p_payment->>'amount')::numeric;
  if v_amount <= 0 then return false; end if;
  if coalesce(jsonb_typeof(p_payment->'paidAt'), 'null') <> 'string' then return false; end if;
  perform (p_payment->>'paidAt')::timestamptz;
  return true;
exception when others then
  return false;
end
$$;

create or replace function public.udhar_setu_valid_history_record(p_record jsonb)
returns boolean
language plpgsql
stable
set search_path = pg_catalog
as $$
declare
  v_amount numeric;
  v_settled numeric;
  v_prior_paid numeric := 0;
  v_payment jsonb;
  v_payments jsonb;
begin
  if coalesce(jsonb_typeof(p_record), 'null') <> 'object' then return false; end if;
  if coalesce(jsonb_typeof(p_record->'id'), 'null') <> 'string' or nullif(btrim(p_record->>'id'), '') is null then return false; end if;
  if coalesce(jsonb_typeof(p_record->'entryId'), 'null') <> 'string' or nullif(btrim(p_record->>'entryId'), '') is null then return false; end if;
  if coalesce(jsonb_typeof(p_record->'amount'), 'null') <> 'number' or coalesce(jsonb_typeof(p_record->'settledAmount'), 'null') <> 'number' then return false; end if;
  v_amount := (p_record->>'amount')::numeric;
  v_settled := (p_record->>'settledAmount')::numeric;
  if v_amount <= 0 or v_settled < 0 or v_settled > v_amount then return false; end if;
  if coalesce(jsonb_typeof(p_record->'note'), 'null') <> 'string' then return false; end if;
  if coalesce(jsonb_typeof(p_record->'takenDate'), 'null') <> 'string' or (p_record->>'takenDate')::date > current_date then return false; end if;
  if (p_record->>'takenDate') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  if not (p_record ? 'settledDate') or jsonb_typeof(p_record->'settledDate') not in ('null', 'string') then return false; end if;
  if jsonb_typeof(p_record->'settledDate') = 'string' then perform (p_record->>'settledDate')::timestamptz; end if;
  if not (p_record ? 'daysTaken') or coalesce(jsonb_typeof(p_record->'daysTaken'), 'null') not in ('null', 'number') then return false; end if;
  if jsonb_typeof(p_record->'daysTaken') = 'number' and (p_record->>'daysTaken')::numeric < 0 then return false; end if;
  if coalesce(p_record->>'kind', '') not in ('settled', 'cancelled-deleted') then return false; end if;
  if p_record->>'kind' = 'settled' and (v_settled <> v_amount or jsonb_typeof(p_record->'settledDate') <> 'string') then return false; end if;
  if p_record ? 'customerId' and (jsonb_typeof(p_record->'customerId') <> 'string' or nullif(btrim(p_record->>'customerId'), '') is null) then return false; end if;
  if p_record ? 'customerName' and (jsonb_typeof(p_record->'customerName') <> 'string' or nullif(btrim(p_record->>'customerName'), '') is null) then return false; end if;
  if p_record ? 'phone' and (jsonb_typeof(p_record->'phone') <> 'string' or (p_record->>'phone') <> '' and (p_record->>'phone') !~ '^[6-9][0-9]{9}$') then return false; end if;
  v_payments := coalesce(p_record->'payments', '[]'::jsonb);
  if jsonb_typeof(v_payments) <> 'array' then return false; end if;
  for v_payment in select value from jsonb_array_elements(v_payments) as p(value) loop
    if not public.udhar_setu_valid_payment_record(v_payment) then return false; end if;
    v_prior_paid := v_prior_paid + (v_payment->>'amount')::numeric;
  end loop;
  if v_prior_paid >= v_amount then return false; end if;
  if (select count(*) from jsonb_array_elements(v_payments)) <>
     (select count(distinct value->>'id') from jsonb_array_elements(v_payments) as p(value)) then return false; end if;
  return true;
exception when others then
  return false;
end
$$;

create or replace function public.save_udhar_setu_app_data(p_user_id uuid, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_entry jsonb;
  v_customer jsonb;
  v_record jsonb;
  v_payment jsonb;
  v_amount numeric;
  v_now timestamptz := clock_timestamp();
  v_payments jsonb;
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'Account mismatch.' using errcode = '42501';
  end if;
  if not public.udhar_setu_has_access() then
    raise exception 'An active trial or subscription is required to sync ledger data.' using errcode = '42501';
  end if;
  if coalesce(jsonb_typeof(p_data), 'null') <> 'object' or pg_column_size(p_data) > 5242880 then
    raise exception 'Ledger snapshot must be a JSON object under 5 MB.' using errcode = '22023';
  end if;
  if coalesce(jsonb_typeof(p_data->'entries'), 'null') <> 'array' or coalesce(jsonb_typeof(p_data->'customers'), 'null') <> 'array' or
     coalesce(jsonb_typeof(p_data->'history'), 'null') <> 'array' then
    raise exception 'Ledger snapshot is missing required arrays.' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_data->'entries')) <>
     (select count(distinct value->>'id') from jsonb_array_elements(p_data->'entries') as e(value)) then
    raise exception 'Duplicate or malformed entry identifiers.' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_data->'customers')) <>
     (select count(distinct value->>'id') from jsonb_array_elements(p_data->'customers') as c(value)) then
    raise exception 'Duplicate or malformed customer identifiers.' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_data->'history')) <>
     (select count(distinct value->>'id') from jsonb_array_elements(p_data->'history') as h(value)) then
    raise exception 'Duplicate or malformed history identifiers.' using errcode = '22023';
  end if;
  for v_customer in select value from jsonb_array_elements(p_data->'customers') as c(value) loop
    if coalesce(jsonb_typeof(v_customer), 'null') <> 'object' or
       coalesce(jsonb_typeof(v_customer->'id'), 'null') <> 'string' or nullif(btrim(v_customer->>'id'), '') is null or
       coalesce(jsonb_typeof(v_customer->'name'), 'null') <> 'string' or nullif(btrim(v_customer->>'name'), '') is null or
       coalesce(jsonb_typeof(v_customer->'phone'), 'null') <> 'string' or
       (v_customer->>'phone') <> '' and (v_customer->>'phone') !~ '^[6-9][0-9]{9}$' then
      raise exception 'Invalid customer record.' using errcode = '22023';
    end if;
    if coalesce(jsonb_typeof(v_customer->'createdAt'), 'null') <> 'string' then raise exception 'Invalid customer timestamp.' using errcode = '22023'; end if;
    perform (v_customer->>'createdAt')::timestamptz;
    if coalesce(jsonb_typeof(v_customer->'history'), 'null') <> 'array' then
      raise exception 'Customer history must be an array.' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_customer->'history') as h(value)
               where not public.udhar_setu_valid_history_record(value)) then
      raise exception 'Invalid customer history record.' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements(v_customer->'history')) <>
       (select count(distinct value->>'id') from jsonb_array_elements(v_customer->'history') as h(value)) then
      raise exception 'Duplicate customer history identifiers.' using errcode = '22023';
    end if;
  end loop;
  for v_entry in select value from jsonb_array_elements(p_data->'entries') as e(value) loop
    if coalesce(jsonb_typeof(v_entry), 'null') <> 'object' or
       coalesce(jsonb_typeof(v_entry->'id'), 'null') <> 'string' or nullif(btrim(v_entry->>'id'), '') is null or
       coalesce(jsonb_typeof(v_entry->'customerId'), 'null') <> 'string' or nullif(btrim(v_entry->>'customerId'), '') is null or
       coalesce(jsonb_typeof(v_entry->'customerName'), 'null') <> 'string' or nullif(btrim(v_entry->>'customerName'), '') is null or
       coalesce(jsonb_typeof(v_entry->'phone'), 'null') <> 'string' or
       (v_entry->>'phone') <> '' and (v_entry->>'phone') !~ '^[6-9][0-9]{9}$' or
       coalesce(jsonb_typeof(v_entry->'amount'), 'null') <> 'number' or coalesce(jsonb_typeof(v_entry->'note'), 'null') <> 'string' then
      raise exception 'Invalid ledger entry.' using errcode = '22023';
    end if;
    v_amount := (v_entry->>'amount')::numeric;
    if v_amount <= 0 then raise exception 'Entry amount must be positive.' using errcode = '22023'; end if;
    if coalesce(jsonb_typeof(v_entry->'date'), 'null') <> 'string' or (v_entry->>'date') !~ '^\d{4}-\d{2}-\d{2}$' or
       (v_entry->>'date')::date > current_date then
      raise exception 'Entry date must be a valid date no later than today.' using errcode = '22023';
    end if;
    if coalesce(jsonb_typeof(v_entry->'createdAt'), 'null') <> 'string' then raise exception 'Invalid entry timestamp.' using errcode = '22023'; end if;
    perform (v_entry->>'createdAt')::timestamptz;
    if v_entry ? 'reminderSentOn' and jsonb_typeof(v_entry->'reminderSentOn') not in ('null', 'string') then
      raise exception 'Invalid reminder date.' using errcode = '22023';
    end if;
    if jsonb_typeof(v_entry->'reminderSentOn') = 'string' and ((v_entry->>'reminderSentOn') !~ '^\\d{4}-\\d{2}-\\d{2}
      raise exception 'Reminder date cannot be in the future.' using errcode = '22023';
    end if;
    if not exists (select 1 from jsonb_array_elements(p_data->'customers') as c(value) where value->>'id' = v_entry->>'customerId') then
      raise exception 'Entry references a missing customer.' using errcode = '22023';
    end if;
    v_payments := coalesce(v_entry->'payments', '[]'::jsonb);
    if jsonb_typeof(v_payments) <> 'array' or exists (
      select 1 from jsonb_array_elements(v_payments) as p(value)
      where not public.udhar_setu_valid_payment_record(value)
    ) then raise exception 'Invalid partial payment record.' using errcode = '22023'; end if;
    if (select count(*) from jsonb_array_elements(v_payments)) <>
       (select count(distinct value->>'id') from jsonb_array_elements(v_payments) as p(value)) then
      raise exception 'Duplicate partial payment identifiers.' using errcode = '22023';
    end if;
  end loop;
  for v_record in select value from jsonb_array_elements(p_data->'history') as h(value) loop
    if not public.udhar_setu_valid_history_record(v_record) then
      raise exception 'Invalid settlement history record.' using errcode = '22023';
    end if;
  end loop;
  if p_data ? 'shopName' and coalesce(jsonb_typeof(p_data->'shopName'), 'null') <> 'string' then
    raise exception 'Invalid shop name.' using errcode = '22023';
  end if;
  if p_data ? 'version' and coalesce(jsonb_typeof(p_data->'version'), 'null') <> 'number' then
    raise exception 'Invalid data version.' using errcode = '22023';
  end if;
  if p_data ? 'shopPhone' and (coalesce(jsonb_typeof(p_data->'shopPhone'), 'null') <> 'string' or
     (p_data->>'shopPhone') <> '' and (p_data->>'shopPhone') !~ '^[6-9][0-9]{9}$') then
    raise exception 'Invalid shop mobile number.' using errcode = '22023';
  end if;
  insert into public.user_app_data (user_id, data, updated_at)
  values (p_user_id, p_data, v_now)
  on conflict (user_id) do update
    set data = excluded.data, updated_at = excluded.updated_at;
  return v_now;
end
$$;

revoke all on function public.udhar_setu_valid_payment_record(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.udhar_setu_valid_history_record(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_udhar_setu_app_data(uuid, jsonb) from public, anon;
grant execute on function public.save_udhar_setu_app_data(uuid, jsonb) to authenticated;
revoke insert, update, delete, truncate, trigger, references on table public.user_app_data from authenticated;
 or (v_entry->>'reminderSentOn')::date > current_date) then
      raise exception 'Reminder date cannot be in the future.' using errcode = '22023';
    end if;
    if not exists (select 1 from jsonb_array_elements(p_data->'customers') as c(value) where value->>'id' = v_entry->>'customerId') then
      raise exception 'Entry references a missing customer.' using errcode = '22023';
    end if;
    v_payments := coalesce(v_entry->'payments', '[]'::jsonb);
    if jsonb_typeof(v_payments) <> 'array' or exists (
      select 1 from jsonb_array_elements(v_payments) as p(value)
      where not public.udhar_setu_valid_payment_record(value)
    ) then raise exception 'Invalid partial payment record.' using errcode = '22023'; end if;
    if (select count(*) from jsonb_array_elements(v_payments)) <>
       (select count(distinct value->>'id') from jsonb_array_elements(v_payments) as p(value)) then
      raise exception 'Duplicate partial payment identifiers.' using errcode = '22023';
    end if;
  end loop;
  for v_record in select value from jsonb_array_elements(p_data->'history') as h(value) loop
    if not public.udhar_setu_valid_history_record(v_record) then
      raise exception 'Invalid settlement history record.' using errcode = '22023';
    end if;
  end loop;
  if p_data ? 'shopPhone' and (coalesce(jsonb_typeof(p_data->'shopPhone'), 'null') <> 'string' or
     (p_data->>'shopPhone') <> '' and (p_data->>'shopPhone') !~ '^[6-9][0-9]{9}$') then
    raise exception 'Invalid shop mobile number.' using errcode = '22023';
  end if;
  insert into public.user_app_data (user_id, data, updated_at)
  values (p_user_id, p_data, v_now)
  on conflict (user_id) do update
    set data = excluded.data, updated_at = excluded.updated_at;
  return v_now;
end
$$;

revoke all on function public.udhar_setu_valid_payment_record(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.udhar_setu_valid_history_record(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_udhar_setu_app_data(uuid, jsonb) from public, anon;
grant execute on function public.save_udhar_setu_app_data(uuid, jsonb) to authenticated;
revoke insert, update, delete, truncate, trigger, references on table public.user_app_data from authenticated;
