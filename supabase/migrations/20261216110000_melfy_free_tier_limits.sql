-- New registrations receive active Free access. Paid upgrades remain backend-controlled.
create or replace function public.create_default_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.subscriptions (user_id, plan, status, expires_at)
  values (new.id, 'pessoal', 'active', null)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Enforce Free plan limits at database level, not only in the interface.
create or replace function public.enforce_melfy_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_advanced boolean;
  current_count integer;
begin
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = new.user_id
      and s.status = 'active'
      and (s.expires_at is null or s.expires_at >= current_date)
      and s.plan in ('avancado', 'casa')
  ) into is_advanced;

  if tg_table_name = 'accounts' and tg_op = 'INSERT' and not is_advanced then
    select count(*) into current_count from public.accounts a where a.user_id = new.user_id;
    if current_count >= 2 then
      raise exception 'O plano Free permite até 2 contas. Actualize para Avançado.' using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'household_bills' and tg_op = 'INSERT' and coalesce(new.active, true) and not is_advanced then
    select count(*) into current_count from public.household_bills b where b.user_id = new.user_id and b.active = true;
    if current_count >= 3 then
      raise exception 'O plano Free permite até 3 despesas fixas. Actualize para Avançado.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_melfy_account_plan_limit on public.accounts;
create trigger enforce_melfy_account_plan_limit before insert on public.accounts
for each row execute function public.enforce_melfy_plan_limits();

drop trigger if exists enforce_melfy_fixed_bill_plan_limit on public.household_bills;
create trigger enforce_melfy_fixed_bill_plan_limit before insert on public.household_bills
for each row execute function public.enforce_melfy_plan_limits();
