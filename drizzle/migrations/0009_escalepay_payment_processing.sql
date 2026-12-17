create index if not exists escalepay_webhook_events_provider_event_id_idx
  on public.escalepay_webhook_events (provider_event_id);

create or replace function public.process_escalepay_payment(
  _event_id uuid,
  _email text,
  _billing_cycle text,
  _provider_ref text,
  _note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  matches integer;
  target_user uuid;
  s public.subscriptions;
  base_date date;
  new_end date;
begin
  if _billing_cycle not in ('mensal', 'anual') then
    raise exception 'Ciclo de facturação inválido.';
  end if;
  if coalesce(btrim(_provider_ref), '') = '' or coalesce(btrim(_email), '') = '' then
    raise exception 'Referência e email são obrigatórios.';
  end if;

  -- Serialise deliveries of the same payment so it can only be counted once.
  perform pg_advisory_xact_lock(hashtextextended('escalepay:' || _provider_ref, 0));

  if exists (
    select 1 from public.escalepay_webhook_events e
    where e.provider_event_id = _provider_ref
      and e.processing_status = 'processed'
      and e.id <> _event_id
  ) then
    update public.escalepay_webhook_events
      set processing_status = 'ignored', processing_note = 'Pagamento já processado anteriormente (duplicado).'
      where id = _event_id;
    return jsonb_build_object('result', 'duplicate');
  end if;

  select count(*), (array_agg(u.id))[1] into matches, target_user
  from auth.users u
  where lower(u.email) = lower(btrim(_email))
    and u.email_confirmed_at is not null;

  if matches <> 1 then
    update public.escalepay_webhook_events
      set processing_status = 'failed',
          processing_note = 'Pagamento aprovado, mas não existe uma conta Melfy confirmada com o email ' || lower(btrim(_email)) || '. Activar manualmente.'
      where id = _event_id;
    return jsonb_build_object('result', 'user_not_found');
  end if;

  select * into s from public.subscriptions where user_id = target_user for update;

  if found and s.status = 'active' and s.plan in ('avancado', 'casa') and s.expires_at is null then
    -- Access without end date granted by the administrator: never shorten it.
    new_end := null;
  else
    if found and s.status = 'active' and s.plan in ('avancado', 'casa') and s.expires_at >= current_date then
      base_date := s.expires_at;
    else
      base_date := current_date;
    end if;
    new_end := (base_date + case when _billing_cycle = 'anual' then interval '1 year' else interval '1 month' end)::date;
  end if;

  insert into public.subscriptions (user_id, plan, status, expires_at)
  values (target_user, 'avancado', 'active', new_end)
  on conflict (user_id) do update
    set plan = 'avancado', status = 'active', expires_at = excluded.expires_at, updated_at = now();

  update public.escalepay_webhook_events
    set processing_status = 'processed',
        processing_note = left(coalesce(_note, 'Pagamento confirmado.') || ' Conta: ' || target_user::text || '; válido até ' || coalesce(new_end::text, 'sem data') || '.', 500)
    where id = _event_id;

  return jsonb_build_object('result', 'activated', 'user_id', target_user, 'expires_at', new_end);
end;
$$;

revoke all on function public.process_escalepay_payment(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.process_escalepay_payment(uuid, text, text, text, text) to service_role;