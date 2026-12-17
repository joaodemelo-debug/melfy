-- Allow authenticated users whose paid plan expired (or who await activation without an active admin suspension)
-- to switch to the active Free plan ('pessoal'). Free-tier limits remain enforced by database triggers.
create or replace function public.activate_free_plan()
returns public.subscriptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  current_sub public.subscriptions;
  updated_sub public.subscriptions;
begin
  if uid is null then
    raise exception 'Sessão expirada. Inicie sessão novamente.' using errcode = '28000';
  end if;

  select * into current_sub
  from public.subscriptions
  where user_id = uid
  for update;

  if found
    and current_sub.status = 'suspended'
    and current_sub.expires_at is not null
    and current_sub.expires_at::date >= current_date
  then
    raise exception 'A sua subscrição está temporariamente suspensa pelo administrador.' using errcode = '42501';
  end if;

  insert into public.subscriptions (user_id, plan, status, expires_at)
  values (uid, 'pessoal', 'active', null)
  on conflict (user_id) do update
    set plan = 'pessoal',
        status = 'active',
        expires_at = null,
        updated_at = now()
  returning * into updated_sub;

  return updated_sub;
end;
$$;

revoke all on function public.activate_free_plan() from public, anon;
grant execute on function public.activate_free_plan() to authenticated, service_role;
