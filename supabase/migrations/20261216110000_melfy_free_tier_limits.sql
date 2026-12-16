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

-- Enforce the Free account limit in the database. Admin accounts are exempt.
create or replace function public.enforce_melfy_account_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_advanced boolean;
  current_count integer;
begin
  if public.has_role(_user_id => new.user_id, _role => 'admin'::public.app_role) then return new; end if;
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = new.user_id and s.status = 'active'
      and (s.expires_at is null or s.expires_at >= current_date)
      and s.plan in ('avancado', 'casa')
  ) into is_advanced;
  if not is_advanced then
    select count(*) into current_count from public.accounts a where a.user_id = new.user_id;
    if current_count >= 2 then
      raise exception 'O plano Free permite até 2 contas. Actualize para Avançado.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- Enforce the Free fixed-expense limit on creation and reactivation.
create or replace function public.enforce_melfy_fixed_bill_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_advanced boolean;
  current_count integer;
begin
  if public.has_role(_user_id => new.user_id, _role => 'admin'::public.app_role) then return new; end if;
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = new.user_id and s.status = 'active'
      and (s.expires_at is null or s.expires_at >= current_date)
      and s.plan in ('avancado', 'casa')
  ) into is_advanced;
  if not is_advanced and coalesce(new.active, true) then
    select count(*) into current_count
    from public.household_bills b
    where b.user_id = new.user_id and b.active = true
      and (tg_op = 'INSERT' or b.id <> new.id);
    if current_count >= 3 then
      raise exception 'O plano Free permite até 3 despesas fixas. Actualize para Avançado.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_melfy_account_plan_limit on public.accounts;
create trigger enforce_melfy_account_plan_limit before insert on public.accounts
for each row execute function public.enforce_melfy_account_limit();

drop trigger if exists enforce_melfy_fixed_bill_plan_limit on public.household_bills;
create trigger enforce_melfy_fixed_bill_plan_limit before insert or update on public.household_bills
for each row execute function public.enforce_melfy_fixed_bill_limit();
