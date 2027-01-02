-- Real-time subscription lifecycle agent:
-- Tracks exact start dates, calendar-month/year anniversary expiration dates,
-- billing cycles, audit logs, and automated activation/deactivation RPCs.

-- 1. Non-destructive columns on public.subscriptions
alter table public.subscriptions
  add column if not exists started_at date,
  add column if not exists billing_cycle text,
  add column if not exists last_payment_at timestamptz,
  add column if not exists auto_downgraded_at timestamptz,
  add column if not exists deactivated_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_billing_cycle_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_billing_cycle_check
      check (billing_cycle is null or billing_cycle in ('mensal', 'anual'));
  end if;
end;
$$;

-- Backfill started_at safely for existing active paid subscriptions
update public.subscriptions
set started_at = coalesce(started_at, created_at::date)
where started_at is null
  and plan in ('avancado', 'casa')
  and status = 'active';

-- 2. Audit log table (admin read-only; writes via SECURITY DEFINER / service_role only)
create table if not exists public.subscription_agent_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  action text not null
    check (action in ('activated', 'renewed', 'expired_downgraded', 'deactivated', 'manual_update')),
  previous_plan text,
  next_plan text not null,
  previous_status text,
  next_status text not null,
  started_at date,
  expires_at date,
  billing_cycle text
    check (billing_cycle is null or billing_cycle in ('mensal', 'anual')),
  source text not null default 'agent_cron',
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists subscription_agent_logs_created_at_idx
  on public.subscription_agent_logs (created_at desc);

create index if not exists subscription_agent_logs_user_id_idx
  on public.subscription_agent_logs (user_id, created_at desc);

alter table public.subscription_agent_logs enable row level security;

drop policy if exists "Admins can view subscription agent logs" on public.subscription_agent_logs;
create policy "Admins can view subscription agent logs"
  on public.subscription_agent_logs
  for select
  to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role));

-- 3. Pure calendar helpers (Africa/Maputo timezone + exact anniversary month clamping)
create or replace function public.melfy_today()
returns date
language sql
stable
set search_path = public, pg_temp
as $$
  select (now() at time zone 'Africa/Maputo')::date;
$$;

create or replace function public.add_billing_cycle(_base_date date, _cycle text)
returns date
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if _cycle = 'mensal' then
    -- PostgreSQL clamps month-end automatically (e.g. 2027-01-31 + 1 month = 2027-02-28)
    return (_base_date + interval '1 month')::date;
  elsif _cycle = 'anual' then
    return (_base_date + interval '1 year')::date;
  end if;
  raise exception 'Ciclo de faturação inválido: % (use mensal ou anual)', _cycle
    using errcode = '22023';
end;
$$;

-- 4. Authorization guard helper (service_role or verified admin only)
create or replace function public.is_subscription_agent_authorized()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    coalesce(auth.role(), '') = 'service_role'
    or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
    or (
      auth.uid() is not null
      and public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role)
    );
$$;

revoke all on function public.is_subscription_agent_authorized() from public, anon;
grant execute on function public.is_subscription_agent_authorized() to authenticated, service_role;

-- 5. Keep started_at and last_payment_at populated automatically across all write paths
create or replace function public.trg_subscriptions_auto_dates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := public.melfy_today();
  v_new_paid boolean := new.plan in ('avancado', 'casa') and new.status = 'active';
  v_old_paid boolean := (tg_op = 'UPDATE') and old.plan in ('avancado', 'casa') and old.status = 'active';
begin
  if tg_op = 'INSERT' then
    if v_new_paid then
      if new.started_at is null then
        new.started_at := v_today;
      end if;
      if new.last_payment_at is null then
        new.last_payment_at := now();
      end if;
      new.auto_downgraded_at := null;
      new.deactivated_at := null;
    end if;
    return new;
  end if;

  if v_new_paid and not v_old_paid then
    if new.started_at is null or new.started_at = old.started_at then
      new.started_at := v_today;
    end if;
    new.last_payment_at := coalesce(new.last_payment_at, now());
    if old.last_payment_at is not distinct from new.last_payment_at then
      new.last_payment_at := now();
    end if;
    new.auto_downgraded_at := null;
    new.deactivated_at := null;
  elsif v_new_paid and v_old_paid then
    if new.expires_at is not null
       and (old.expires_at is null or new.expires_at::date > old.expires_at::date)
    then
      if old.last_payment_at is not distinct from new.last_payment_at then
        new.last_payment_at := now();
      end if;
      new.auto_downgraded_at := null;
      new.deactivated_at := null;
    end if;
    if new.started_at is null then
      new.started_at := coalesce(old.started_at, v_today);
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists subscriptions_auto_dates_trg on public.subscriptions;
create trigger subscriptions_auto_dates_trg
  before insert or update on public.subscriptions
  for each row
  execute function public.trg_subscriptions_auto_dates();

-- 6. Real-time audit logging for updates made outside the agent RPCs
create or replace function public.trg_subscriptions_audit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_action text;
  v_source text := 'admin_manual';
  v_new_paid boolean := new.plan in ('avancado', 'casa') and new.status = 'active';
  v_old_paid boolean := (tg_op = 'UPDATE') and old.plan in ('avancado', 'casa') and old.status = 'active';
begin
  if current_setting('melfy.skip_sub_audit', true) = '1' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if v_new_paid then
      v_action := 'activated';
    elsif new.plan = 'pessoal' and new.status = 'active' then
      v_action := 'manual_update';
      v_source := 'free_activation';
    else
      return new;
    end if;
  else
    if old.plan is not distinct from new.plan
       and old.status is not distinct from new.status
       and old.expires_at is not distinct from new.expires_at
       and old.started_at is not distinct from new.started_at
    then
      return new;
    end if;

    if v_new_paid and not v_old_paid then
      v_action := 'activated';
    elsif v_new_paid and v_old_paid and new.expires_at is not null and (old.expires_at is null or new.expires_at > old.expires_at) then
      v_action := 'renewed';
    elsif new.status = 'suspended' and old.status is distinct from 'suspended' then
      v_action := 'deactivated';
    elsif old.plan in ('avancado', 'casa') and new.plan = 'pessoal' and new.status = 'active' then
      v_action := 'expired_downgraded';
      v_source := 'free_activation';
    else
      v_action := 'manual_update';
    end if;
  end if;

  insert into public.subscription_agent_logs (
    user_id, action, previous_plan, next_plan, previous_status, next_status,
    started_at, expires_at, billing_cycle, source, reason
  )
  values (
    new.user_id,
    v_action,
    case when tg_op = 'UPDATE' then old.plan else null end,
    new.plan,
    case when tg_op = 'UPDATE' then old.status else null end,
    new.status,
    new.started_at,
    new.expires_at,
    new.billing_cycle,
    v_source,
    'Alteração registada automaticamente.'
  );

  return new;
end;
$$;

drop trigger if exists subscriptions_audit_trg on public.subscriptions;
create trigger subscriptions_audit_trg
  after insert or update on public.subscriptions
  for each row
  execute function public.trg_subscriptions_audit();

-- 7. Atomic activation / renewal RPC using exact calendar-month/year anniversary dates
create or replace function public.activate_subscription_cycle(
  _user_id uuid,
  _plan text default 'avancado',
  _cycle text default 'mensal',
  _source text default 'admin_manual',
  _reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := public.melfy_today();
  v_existing public.subscriptions;
  v_started date;
  v_expires date;
  v_action text;
  v_old_plan text := null;
  v_old_status text := null;
  v_source text := coalesce(nullif(trim(_source), ''), 'admin_manual');
begin
  if not public.is_subscription_agent_authorized() then
    raise exception 'Acesso reservado ao administrador ou serviço autorizado.' using errcode = '42501';
  end if;

  if _plan not in ('pessoal', 'avancado') then
    raise exception 'Plano inválido: %', _plan using errcode = '22023';
  end if;

  if _cycle not in ('mensal', 'anual') then
    raise exception 'Ciclo inválido: %', _cycle using errcode = '22023';
  end if;

  perform set_config('melfy.skip_sub_audit', '1', true);

  select * into v_existing
  from public.subscriptions
  where user_id = _user_id
  for update;

  if found then
    v_old_plan := v_existing.plan;
    v_old_status := v_existing.status;
  end if;

  if _plan = 'pessoal' then
    v_started := v_today;
    v_expires := null;
    v_action := 'manual_update';
  elsif found
     and v_existing.plan in ('avancado', 'casa')
     and v_existing.status = 'active'
     and v_existing.expires_at is not null
     and v_existing.expires_at::date >= v_today
  then
    v_started := coalesce(v_existing.started_at, v_today);
    v_expires := public.add_billing_cycle(v_existing.expires_at::date, _cycle);
    v_action := 'renewed';
  else
    v_started := v_today;
    v_expires := public.add_billing_cycle(v_today, _cycle);
    v_action := 'activated';
  end if;

  insert into public.subscriptions (
    user_id, plan, status, started_at, expires_at, billing_cycle,
    last_payment_at, auto_downgraded_at, deactivated_at, updated_at
  )
  values (
    _user_id,
    _plan,
    'active',
    v_started,
    v_expires,
    case when _plan = 'avancado' then _cycle else null end,
    case when _plan = 'avancado' then now() else null end,
    null,
    null,
    now()
  )
  on conflict (user_id) do update
    set plan = excluded.plan,
        status = 'active',
        started_at = excluded.started_at,
        expires_at = excluded.expires_at,
        billing_cycle = excluded.billing_cycle,
        last_payment_at = case
          when excluded.plan = 'avancado' then now()
          else public.subscriptions.last_payment_at
        end,
        auto_downgraded_at = null,
        deactivated_at = null,
        updated_at = now();

  insert into public.subscription_agent_logs (
    user_id, action, previous_plan, next_plan, previous_status, next_status,
    started_at, expires_at, billing_cycle, source, reason
  )
  values (
    _user_id,
    v_action,
    v_old_plan,
    _plan,
    v_old_status,
    'active',
    v_started,
    v_expires,
    case when _plan = 'avancado' then _cycle else null end,
    v_source,
    coalesce(
      nullif(trim(_reason), ''),
      case
        when v_action = 'renewed' then 'Renovação automática por aniversário (' || _cycle || ').'
        when v_action = 'activated' then 'Ativação automática por aniversário (' || _cycle || ').'
        else 'Atualização para plano Free.'
      end
    )
  );

  return jsonb_build_object(
    'user_id', _user_id,
    'plan', _plan,
    'status', 'active',
    'billing_cycle', case when _plan = 'avancado' then _cycle else null end,
    'started_at', v_started,
    'expires_at', v_expires,
    'next_payment_date', v_expires,
    'action', v_action
  );
end;
$$;

revoke all on function public.activate_subscription_cycle(uuid, text, text, text, text) from public, anon;
grant execute on function public.activate_subscription_cycle(uuid, text, text, text, text) to authenticated, service_role;

-- 8. Automated expiration & reconciliation RPC (called by scheduled agent or admin)
-- Transitions expired paid subscriptions cleanly to Free ('pessoal', active, expires_at null)
-- so RLS keeps Free features accessible while immediately removing Avançado access.
create or replace function public.run_subscription_agent(_source text default 'agent_cron')
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := public.melfy_today();
  v_downgraded integer := 0;
  v_cleaned_free integer := 0;
  v_expiring_soon integer := 0;
  v_source text := coalesce(nullif(trim(_source), ''), 'agent_cron');
  v_row record;
begin
  if not public.is_subscription_agent_authorized() then
    raise exception 'Acesso reservado ao administrador ou serviço autorizado.' using errcode = '42501';
  end if;

  perform set_config('melfy.skip_sub_audit', '1', true);

  for v_row in
    select s.*
    from public.subscriptions s
    where s.status = 'active'
      and s.expires_at is not null
      and s.expires_at::date < v_today
      and not public.has_role(_user_id => s.user_id, _role => 'admin'::public.app_role)
    for update skip locked
  loop
    if v_row.plan in ('avancado', 'casa') then
      update public.subscriptions
      set plan = 'pessoal',
          status = 'active',
          expires_at = null,
          billing_cycle = null,
          auto_downgraded_at = now(),
          deactivated_at = now(),
          updated_at = now()
      where id = v_row.id;

      insert into public.subscription_agent_logs (
        user_id, action, previous_plan, next_plan, previous_status, next_status,
        started_at, expires_at, billing_cycle, source, reason
      )
      values (
        v_row.user_id,
        'expired_downgraded',
        v_row.plan,
        'pessoal',
        v_row.status,
        'active',
        v_row.started_at,
        v_row.expires_at,
        v_row.billing_cycle,
        v_source,
        'Subscrição expirada em ' || to_char(v_row.expires_at::date, 'DD/MM/YYYY') || ' — revertida para o plano Free.'
      );

      v_downgraded := v_downgraded + 1;
    else
      update public.subscriptions
      set expires_at = null,
          billing_cycle = null,
          auto_downgraded_at = now(),
          updated_at = now()
      where id = v_row.id;

      insert into public.subscription_agent_logs (
        user_id, action, previous_plan, next_plan, previous_status, next_status,
        started_at, expires_at, billing_cycle, source, reason
      )
      values (
        v_row.user_id,
        'manual_update',
        v_row.plan,
        'pessoal',
        v_row.status,
        'active',
        v_row.started_at,
        v_row.expires_at,
        v_row.billing_cycle,
        v_source,
        'Data antiga limpa no plano Free.'
      );

      v_cleaned_free := v_cleaned_free + 1;
    end if;
  end loop;

  select count(*)::integer into v_expiring_soon
  from public.subscriptions s
  where s.status = 'active'
    and s.plan in ('avancado', 'casa')
    and s.expires_at is not null
    and s.expires_at::date between v_today and (v_today + 5);

  return jsonb_build_object(
    'ok', true,
    'today', v_today,
    'downgraded', v_downgraded,
    'cleaned_free', v_cleaned_free,
    'expiring_soon', v_expiring_soon,
    'checked_at', now()
  );
end;
$$;

revoke all on function public.run_subscription_agent(text) from public, anon;
grant execute on function public.run_subscription_agent(text) to authenticated, service_role;

-- 9. Enable Supabase Realtime on subscriptions so connected clients update immediately
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'subscriptions'
    ) then
      alter publication supabase_realtime add table public.subscriptions;
    end if;
  end if;
end;
$$;
