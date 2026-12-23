-- Melfy Financial Architecture Refactor (backward-compatible, zero destructive DROPs)
-- 1. Adds structured account_kind, debit/credit card linkage fields, and soft-delete (deleted_at).
-- 2. Adds partial indexes for active-only reads (deleted_at IS NULL).
-- 3. Adds atomic SECURITY DEFINER RPCs for transfers and soft deletion.

-- Accounts: new domain fields (nullable/defaulted for full backward compatibility)
alter table public.accounts
  add column if not exists account_kind text,
  add column if not exists linked_account_id uuid references public.accounts(id) on delete set null,
  add column if not exists credit_limit numeric(14,2) not null default 0,
  add column if not exists current_statement numeric(14,2) not null default 0,
  add column if not exists closing_day integer,
  add column if not exists due_day integer,
  add column if not exists deleted_at timestamptz;

-- Transactions: soft delete column
alter table public.transactions
  add column if not exists deleted_at timestamptz;

-- Backfill account_kind safely without altering legacy rows' type or initial_balance
update public.accounts
set account_kind = case
  when type in ('mpesa', 'emola', 'mkesh', 'carteira_movel') then 'mobile_wallet'
  when type = 'poupanca' then 'savings'
  when type = 'prazo' then 'term_deposit'
  when type = 'salario' then 'salary'
  when type in ('corrente', 'banco') then 'checking'
  when type = 'dinheiro' then 'cash'
  when type = 'cartao' or account_icon = 'card' then 'debit_card'
  else 'other'
end
where account_kind is null;

-- Non-destructive validation constraints (added only if missing)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'accounts_no_self_link'
  ) then
    alter table public.accounts
      add constraint accounts_no_self_link
      check (linked_account_id is null or linked_account_id <> id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'accounts_credit_values_non_negative'
  ) then
    alter table public.accounts
      add constraint accounts_credit_values_non_negative
      check (credit_limit >= 0 and current_statement >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'accounts_billing_days_valid'
  ) then
    alter table public.accounts
      add constraint accounts_billing_days_valid
      check (
        (closing_day is null or (closing_day >= 1 and closing_day <= 31))
        and (due_day is null or (due_day >= 1 and due_day <= 31))
      );
  end if;
end $$;

-- Partial indexes for fast active-only queries
create index if not exists idx_accounts_active_user
  on public.accounts (user_id, created_at)
  where deleted_at is null;

create index if not exists idx_transactions_active_user_date
  on public.transactions (user_id, tx_date desc)
  where deleted_at is null;

create index if not exists idx_transactions_transfer_group_active
  on public.transactions (user_id, transfer_group)
  where deleted_at is null and transfer_group is not null;

-- Atomic transfer creation (validates ownership, positive amount, distinct accounts)
create or replace function public.create_transfer_atomic(
  _from_account_id uuid,
  _to_account_id uuid,
  _amount numeric,
  _tx_date date,
  _description text default null
)
returns setof public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_from public.accounts;
  v_to public.accounts;
  v_group uuid := gen_random_uuid();
  v_desc text;
begin
  if v_user is null then
    raise exception 'Sessão expirada. Inicie sessão novamente.';
  end if;

  if _amount is null or _amount <= 0 then
    raise exception 'O valor da transferência deve ser superior a zero.';
  end if;

  if _from_account_id is null or _to_account_id is null then
    raise exception 'Selecione as contas de origem e destino.';
  end if;

  select * into v_from
  from public.accounts
  where id = _from_account_id and user_id = v_user and deleted_at is null;
  if not found then
    raise exception 'Conta de origem não encontrada ou sem permissão.';
  end if;

  select * into v_to
  from public.accounts
  where id = _to_account_id and user_id = v_user and deleted_at is null;
  if not found then
    raise exception 'Conta de destino não encontrada ou sem permissão.';
  end if;

  -- Resolve debit card mirrors to their linked account to prevent self-transfers
  if v_from.account_kind = 'debit_card' and v_from.linked_account_id is not null then
    select * into v_from from public.accounts
    where id = v_from.linked_account_id and user_id = v_user and deleted_at is null;
  end if;
  if v_to.account_kind = 'debit_card' and v_to.linked_account_id is not null then
    select * into v_to from public.accounts
    where id = v_to.linked_account_id and user_id = v_user and deleted_at is null;
  end if;

  if v_from.id = v_to.id then
    raise exception 'Escolha duas contas diferentes para transferir.';
  end if;

  v_desc := coalesce(nullif(trim(_description), ''), 'Transferência ' || v_from.name || ' → ' || v_to.name);

  return query
  insert into public.transactions (
    user_id, type, account_id, amount, tx_date, description, transfer_group, confirmed
  ) values
    (v_user, 'transfer_out', v_from.id, _amount, _tx_date, v_desc, v_group, true),
    (v_user, 'transfer_in', v_to.id, _amount, _tx_date, v_desc, v_group, true)
  returning *;
end;
$$;

grant execute on function public.create_transfer_atomic(uuid, uuid, numeric, date, text) to authenticated;

-- Atomic soft delete for a transaction (reverses both legs when part of a transfer)
create or replace function public.soft_delete_transaction(_transaction_id uuid)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_tx public.transactions;
  v_ids uuid[];
begin
  if v_user is null then
    raise exception 'Sessão expirada. Inicie sessão novamente.';
  end if;

  select * into v_tx
  from public.transactions
  where id = _transaction_id and user_id = v_user and deleted_at is null
  for update;

  if not found then
    return array[]::uuid[];
  end if;

  if v_tx.transfer_group is not null then
    with updated as (
      update public.transactions
      set deleted_at = now(), updated_at = now()
      where user_id = v_user
        and transfer_group = v_tx.transfer_group
        and deleted_at is null
      returning id
    )
    select coalesce(array_agg(id), array[]::uuid[]) into v_ids from updated;
  else
    with updated as (
      update public.transactions
      set deleted_at = now(), updated_at = now()
      where id = _transaction_id
        and user_id = v_user
        and deleted_at is null
      returning id
    )
    select coalesce(array_agg(id), array[]::uuid[]) into v_ids from updated;
  end if;

  return v_ids;
end;
$$;

grant execute on function public.soft_delete_transaction(uuid) to authenticated;

-- Atomic soft delete for accounts / cards (prevents dangling debit card links)
create or replace function public.soft_delete_account(_account_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_account public.accounts;
begin
  if v_user is null then
    raise exception 'Sessão expirada. Inicie sessão novamente.';
  end if;

  select * into v_account
  from public.accounts
  where id = _account_id and user_id = v_user and deleted_at is null
  for update;

  if not found then
    raise exception 'Conta ou cartão não encontrado.';
  end if;

  if exists (
    select 1 from public.accounts c
    where c.user_id = v_user
      and c.linked_account_id = _account_id
      and c.deleted_at is null
  ) then
    raise exception 'Existem cartões de débito vinculados a esta conta. Desvincule ou elimine-os primeiro.';
  end if;

  update public.accounts
  set deleted_at = now(), updated_at = now()
  where id = _account_id and user_id = v_user;

  return _account_id;
end;
$$;

grant execute on function public.soft_delete_account(uuid) to authenticated;
