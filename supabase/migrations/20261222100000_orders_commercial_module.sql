-- Melfy Commercial Module: orders workflow (9 stages), timeline, visits, companies, stock visibility, and roles.

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'app_role' and e.enumlabel = 'vendedor'
  ) then
    alter type public.app_role add value 'vendedor';
  end if;
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'app_role' and e.enumlabel = 'armazenista'
  ) then
    alter type public.app_role add value 'armazenista';
  end if;
end $$;

create or replace function public.is_commercial_member(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles r
    where r.user_id = _user_id
      and r.role::text in ('admin', 'vendedor', 'armazenista')
  );
$$;

create or replace function public.get_commercial_role(_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select r.role::text
      from public.user_roles r
      where r.user_id = _user_id
        and r.role::text in ('admin', 'vendedor', 'armazenista')
      order by case r.role::text
        when 'admin' then 1
        when 'armazenista' then 2
        when 'vendedor' then 3
        else 4
      end
      limit 1
    ),
    'vendedor'
  );
$$;

-- Client companies
create table if not exists public.commercial_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  nuit text,
  contact_name text,
  contact_phone text,
  location text,
  assigned_seller_id uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.commercial_companies enable row level security;
grant select, insert, update, delete on public.commercial_companies to authenticated;
grant all on public.commercial_companies to service_role;

drop policy if exists "admin all companies" on public.commercial_companies;
create policy "admin all companies" on public.commercial_companies
  for all to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role))
  with check (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role));

drop policy if exists "seller manage assigned companies" on public.commercial_companies;
create policy "seller manage assigned companies" on public.commercial_companies
  for select to authenticated
  using (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and assigned_seller_id = auth.uid()
  );

drop policy if exists "seller insert own companies" on public.commercial_companies;
create policy "seller insert own companies" on public.commercial_companies
  for insert to authenticated
  with check (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and assigned_seller_id = auth.uid()
  );

drop policy if exists "seller update assigned companies" on public.commercial_companies;
create policy "seller update assigned companies" on public.commercial_companies
  for update to authenticated
  using (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and assigned_seller_id = auth.uid()
  )
  with check (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and assigned_seller_id = auth.uid()
  );

drop policy if exists "warehouse read companies" on public.commercial_companies;
create policy "warehouse read companies" on public.commercial_companies
  for select to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'armazenista'::public.app_role));

-- Products / Stock (low-priority visibility control prepared securely in backend)
create table if not exists public.commercial_products (
  id uuid primary key default gen_random_uuid(),
  sku text not null,
  name text not null,
  unit text not null default 'un',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 15 check (low_stock_threshold >= 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.commercial_products enable row level security;
grant select, insert, update, delete on public.commercial_products to authenticated;
grant all on public.commercial_products to service_role;

drop policy if exists "admin all products" on public.commercial_products;
create policy "admin all products" on public.commercial_products
  for all to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role))
  with check (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role));

drop policy if exists "warehouse read products" on public.commercial_products;
create policy "warehouse read products" on public.commercial_products
  for select to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'armazenista'::public.app_role));

-- Sellers do NOT have direct SELECT on raw stock counts; use get_visible_products().
drop policy if exists "seller direct products denied" on public.commercial_products;

create or replace function public.get_visible_products()
returns table (
  id uuid,
  sku text,
  name text,
  unit text,
  unit_price numeric,
  availability text,
  visible_quantity integer,
  low_stock_threshold integer,
  active boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Sessão expirada.';
  end if;
  v_role := public.get_commercial_role(auth.uid());
  return query
  select
    p.id,
    p.sku,
    p.name,
    p.unit,
    p.unit_price,
    case
      when p.stock_quantity <= 0 then 'indisponivel'
      when p.stock_quantity <= p.low_stock_threshold then 'baixo'
      else 'disponivel'
    end as availability,
    case
      when v_role in ('admin', 'armazenista') then p.stock_quantity
      when p.stock_quantity <= p.low_stock_threshold then p.stock_quantity
      else null
    end as visible_quantity,
    case
      when v_role = 'admin' then p.low_stock_threshold
      else null
    end as low_stock_threshold,
    p.active
  from public.commercial_products p
  where p.active = true or v_role = 'admin'
  order by p.name;
end;
$$;

grant execute on function public.get_visible_products() to authenticated;

-- Commercial visits
create table if not exists public.commercial_visits (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.commercial_companies(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  visit_date date not null default current_date,
  outcome text not null check (outcome in ('agendada', 'bem_sucedida', 'sem_sucesso', 'adiada', 'reagendada')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.commercial_visits enable row level security;
grant select, insert, update, delete on public.commercial_visits to authenticated;
grant all on public.commercial_visits to service_role;

drop policy if exists "admin all visits" on public.commercial_visits;
create policy "admin all visits" on public.commercial_visits
  for all to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role))
  with check (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role));

drop policy if exists "seller manage own visits" on public.commercial_visits;
create policy "seller manage own visits" on public.commercial_visits
  for all to authenticated
  using (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and seller_id = auth.uid()
  )
  with check (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and seller_id = auth.uid()
  );

-- Commercial orders (9-stage operational workflow)
create table if not exists public.commercial_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  company_id uuid not null references public.commercial_companies(id) on delete restrict,
  seller_id uuid not null references auth.users(id) on delete restrict,
  from_visit_id uuid references public.commercial_visits(id) on delete set null,
  status text not null default 'iniciado' check (status in (
    'iniciado',
    'pendente_primavera',
    'pendente_aprovacao',
    'faturado',
    'recebido',
    'em_preparacao',
    'pronto_entrega',
    'saiu_entrega',
    'concluido'
  )),
  expected_delivery_date date not null,
  primavera_ref text,
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  items jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.commercial_orders enable row level security;
grant select, insert, update, delete on public.commercial_orders to authenticated;
grant all on public.commercial_orders to service_role;

drop policy if exists "admin all orders" on public.commercial_orders;
create policy "admin all orders" on public.commercial_orders
  for all to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role))
  with check (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role));

drop policy if exists "seller read own orders" on public.commercial_orders;
create policy "seller read own orders" on public.commercial_orders
  for select to authenticated
  using (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and seller_id = auth.uid()
  );

drop policy if exists "seller insert own orders" on public.commercial_orders;
create policy "seller insert own orders" on public.commercial_orders
  for insert to authenticated
  with check (
    public.has_role(_user_id => auth.uid(), _role => 'vendedor'::public.app_role)
    and seller_id = auth.uid()
    and status = 'iniciado'
  );

drop policy if exists "warehouse read assigned stages" on public.commercial_orders;
create policy "warehouse read assigned stages" on public.commercial_orders
  for select to authenticated
  using (
    public.has_role(_user_id => auth.uid(), _role => 'armazenista'::public.app_role)
    and status in ('faturado', 'recebido', 'em_preparacao', 'pronto_entrega', 'saiu_entrega', 'concluido')
  );

-- Order timeline events (append-only via RPC)
create table if not exists public.commercial_order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.commercial_orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_by_name text,
  note text,
  is_delay boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.commercial_order_events enable row level security;
grant select on public.commercial_order_events to authenticated;
grant all on public.commercial_order_events to service_role;

drop policy if exists "admin read events" on public.commercial_order_events;
create policy "admin read events" on public.commercial_order_events
  for select to authenticated
  using (public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role));

drop policy if exists "seller read own order events" on public.commercial_order_events;
create policy "seller read own order events" on public.commercial_order_events
  for select to authenticated
  using (
    exists (
      select 1 from public.commercial_orders o
      where o.id = order_id and o.seller_id = auth.uid()
    )
  );

drop policy if exists "warehouse read warehouse order events" on public.commercial_order_events;
create policy "warehouse read warehouse order events" on public.commercial_order_events
  for select to authenticated
  using (
    public.has_role(_user_id => auth.uid(), _role => 'armazenista'::public.app_role)
    and exists (
      select 1 from public.commercial_orders o
      where o.id = order_id
        and o.status in ('faturado', 'recebido', 'em_preparacao', 'pronto_entrega', 'saiu_entrega', 'concluido')
    )
  );

-- Server-side validated order transition RPC
create or replace function public.transition_order_status(
  _order_id uuid,
  _to_status text,
  _note text default null,
  _is_delay boolean default false,
  _primavera_ref text default null
)
returns public.commercial_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_name text;
  v_order public.commercial_orders;
  v_allowed boolean := false;
begin
  if v_user is null then
    raise exception 'Sessão expirada.';
  end if;

  select * into v_order from public.commercial_orders where id = _order_id for update;
  if not found then
    raise exception 'Encomenda não encontrada.';
  end if;

  v_role := public.get_commercial_role(v_user);
  select coalesce(p.display_name, p.email, 'Utilizador') into v_name
  from public.profiles p where p.id = v_user;

  if v_role = 'admin' then
    v_allowed := _to_status in (
      'iniciado', 'pendente_primavera', 'pendente_aprovacao', 'faturado',
      'recebido', 'em_preparacao', 'pronto_entrega', 'saiu_entrega', 'concluido'
    );
  elsif v_role = 'vendedor' and v_order.seller_id = v_user then
    v_allowed := (v_order.status = 'iniciado' and _to_status = 'pendente_primavera');
  elsif v_role = 'armazenista' then
    v_allowed := (
      (v_order.status = 'faturado' and _to_status = 'recebido') or
      (v_order.status = 'recebido' and _to_status = 'em_preparacao') or
      (v_order.status = 'em_preparacao' and _to_status = 'pronto_entrega')
    );
  end if;

  if not v_allowed then
    raise exception 'Sem permissão para alterar esta encomenda para o estado selecionado.';
  end if;

  insert into public.commercial_order_events (
    order_id, from_status, to_status, changed_by, changed_by_name, note, is_delay
  ) values (
    _order_id, v_order.status, _to_status, v_user, v_name, nullif(trim(_note), ''), coalesce(_is_delay, false)
  );

  update public.commercial_orders
  set status = _to_status,
      primavera_ref = coalesce(nullif(trim(_primavera_ref), ''), primavera_ref),
      updated_at = now()
  where id = _order_id
  returning * into v_order;

  return v_order;
end;
$$;

grant execute on function public.transition_order_status(uuid, text, text, boolean, text) to authenticated;

-- Server-side RPC to create an order and record its initial timeline event atomically
create or replace function public.create_commercial_order(
  _company_id uuid,
  _expected_delivery_date date,
  _items jsonb default '[]'::jsonb,
  _notes text default null,
  _from_visit_id uuid default null,
  _submit_to_primavera boolean default false
)
returns public.commercial_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_name text;
  v_order public.commercial_orders;
  v_total numeric(14,2) := 0;
  v_order_number text;
begin
  if v_user is null then
    raise exception 'Sessão expirada.';
  end if;

  v_role := public.get_commercial_role(v_user);
  if v_role not in ('admin', 'vendedor') then
    raise exception 'Sem permissão para criar encomendas.';
  end if;

  if v_role = 'vendedor' and not exists (
    select 1 from public.commercial_companies c
    where c.id = _company_id and c.assigned_seller_id = v_user
  ) then
    raise exception 'Sem permissão para criar encomendas para esta empresa.';
  end if;

  select coalesce(sum(coalesce((item->>'qty')::numeric, 0) * coalesce((item->>'unit_price')::numeric, 0)), 0)
  into v_total
  from jsonb_array_elements(coalesce(_items, '[]'::jsonb)) as item;

  select coalesce(p.display_name, p.email, 'Utilizador') into v_name
  from public.profiles p where p.id = v_user;

  v_order_number := 'ENC-' || to_char(current_date, 'YYYY') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 5));

  insert into public.commercial_orders (
    order_number, company_id, seller_id, from_visit_id, status,
    expected_delivery_date, total_amount, items, notes
  ) values (
    v_order_number, _company_id, v_user, _from_visit_id,
    case when coalesce(_submit_to_primavera, false) then 'pendente_primavera' else 'iniciado' end,
    _expected_delivery_date, greatest(0, v_total), coalesce(_items, '[]'::jsonb), nullif(trim(_notes), '')
  )
  returning * into v_order;

  insert into public.commercial_order_events (
    order_id, from_status, to_status, changed_by, changed_by_name, note, is_delay
  ) values (
    v_order.id,
    null,
    'iniciado',
    v_user,
    v_name,
    case when _from_visit_id is not null
      then 'Encomenda iniciada a partir de visita comercial.'
      else 'Encomenda iniciada pelo vendedor.'
    end,
    false
  );

  if coalesce(_submit_to_primavera, false) then
    insert into public.commercial_order_events (
      order_id, from_status, to_status, changed_by, changed_by_name, note, is_delay
    ) values (
      v_order.id,
      'iniciado',
      'pendente_primavera',
      v_user,
      v_name,
      'Submetida pelo vendedor para registo no Primavera.',
      false
    );
  end if;

  return v_order;
end;
$$;

grant execute on function public.create_commercial_order(uuid, date, jsonb, text, uuid, boolean) to authenticated;

-- Admin-only RPC to assign commercial role
create or replace function public.set_user_commercial_role(
  _target_user_id uuid,
  _role text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(_user_id => auth.uid(), _role => 'admin'::public.app_role) then
    raise exception 'Apenas administradores podem gerir permissões.';
  end if;
  if _role not in ('admin', 'vendedor', 'armazenista') then
    raise exception 'Perfil inválido.';
  end if;

  delete from public.user_roles
  where user_id = _target_user_id
    and role::text in ('admin', 'vendedor', 'armazenista');

  insert into public.user_roles (user_id, role)
  values (_target_user_id, _role::public.app_role);
end;
$$;

grant execute on function public.set_user_commercial_role(uuid, text) to authenticated;
