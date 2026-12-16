-- New registrations receive active Free access. Paid upgrades remain backend-controlled.
create or replace function public.create_default_subscription()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.subscriptions (user_id, plan, status, expires_at)
  values (new.id, 'pessoal', 'active', null)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Shared trusted plan check. Admins are exempt from feature and usage limits.
create or replace function public.has_melfy_advanced_plan(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.has_role(_user_id => _user_id, _role => 'admin'::public.app_role)
    or exists (
      select 1 from public.subscriptions s
      where s.user_id = _user_id and s.status = 'active'
        and (s.expires_at is null or s.expires_at >= current_date)
        and s.plan in ('avancado', 'casa')
    );
$$;

create or replace function public.enforce_melfy_account_limit()
returns trigger language plpgsql security definer set search_path = public
as $$
declare current_count integer;
begin
  if not public.has_melfy_advanced_plan(new.user_id) then
    select count(*) into current_count from public.accounts a where a.user_id = new.user_id;
    if current_count >= 2 then
      raise exception 'O plano Free permite até 2 contas. Actualize para Avançado.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.enforce_melfy_fixed_bill_limit()
returns trigger language plpgsql security definer set search_path = public
as $$
declare current_count integer;
begin
  if not public.has_melfy_advanced_plan(new.user_id) and coalesce(new.active, true) then
    select count(*) into current_count from public.household_bills b
    where b.user_id = new.user_id and b.active = true
      and (tg_op = 'INSERT' or b.id <> new.id);
    if current_count >= 3 then
      raise exception 'O plano Free permite até 3 despesas fixas. Actualize para Avançado.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.enforce_melfy_transaction_features()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_melfy_advanced_plan(new.user_id) then
    if new.type in ('transfer_in', 'transfer_out') then
      raise exception 'Transferências entre contas estão disponíveis no plano Avançado.' using errcode = 'P0001';
    end if;
    if new.image_path is not null then
      raise exception 'Fotografias de comprovativos estão disponíveis no plano Avançado.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.enforce_melfy_category_budget()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_melfy_advanced_plan(new.user_id) then
    raise exception 'Orçamentos por categoria estão disponíveis no plano Avançado.' using errcode = 'P0001';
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

drop trigger if exists enforce_melfy_transaction_features on public.transactions;
create trigger enforce_melfy_transaction_features before insert or update on public.transactions
for each row execute function public.enforce_melfy_transaction_features();

drop trigger if exists enforce_melfy_category_budget on public.budget_categories;
create trigger enforce_melfy_category_budget before insert or update on public.budget_categories
for each row execute function public.enforce_melfy_category_budget();
