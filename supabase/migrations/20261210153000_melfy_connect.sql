-- Melfy Connect: device registry, secure message inbox and transaction provenance.
-- Raw SMS bodies are stored encrypted by the Edge Function (AES-GCM); never store plaintext here.

create extension if not exists pgcrypto;

create table if not exists public.melfy_connect_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null,
  platform text not null check (platform in ('android', 'ios', 'other')),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  constraint melfy_connect_device_name_length check (char_length(device_name) between 1 and 80)
);

create index if not exists melfy_connect_devices_user_idx
  on public.melfy_connect_devices(user_id, created_at desc);

create table if not exists public.melfy_connect_syncs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null references public.melfy_connect_devices(id) on delete cascade,
  received_count integer not null default 0 check (received_count >= 0),
  processed_count integer not null default 0 check (processed_count >= 0),
  ignored_count integer not null default 0 check (ignored_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists melfy_connect_syncs_user_idx
  on public.melfy_connect_syncs(user_id, started_at desc);

create table if not exists public.melfy_connect_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null references public.melfy_connect_devices(id) on delete cascade,
  sync_id uuid references public.melfy_connect_syncs(id) on delete set null,
  provider text not null default 'mpesa',
  message_hash text not null,
  reference text,
  encrypted_raw_message text not null,
  parsed_payload jsonb,
  status text not null default 'pending'
    check (status in ('processed', 'pending', 'duplicate', 'rejected', 'failed')),
  transaction_id uuid,
  error_message text,
  received_at timestamptz not null default now(),
  occurred_at timestamptz
);

create unique index if not exists melfy_connect_message_hash_unique
  on public.melfy_connect_messages(user_id, provider, message_hash);

create unique index if not exists melfy_connect_message_reference_unique
  on public.melfy_connect_messages(user_id, provider, reference)
  where reference is not null;

create index if not exists melfy_connect_messages_user_status_idx
  on public.melfy_connect_messages(user_id, status, received_at desc);

alter table public.transactions
  add column if not exists source_provider text,
  add column if not exists source_reference text,
  add column if not exists source_fee numeric(14,2),
  add column if not exists source_balance numeric(14,2),
  add column if not exists source_message_id uuid references public.melfy_connect_messages(id) on delete set null,
  add column if not exists sync_status text;

create index if not exists transactions_connect_source_idx
  on public.transactions(user_id, source_provider, source_reference)
  where source_provider is not null;

alter table public.melfy_connect_devices enable row level security;
alter table public.melfy_connect_syncs enable row level security;
alter table public.melfy_connect_messages enable row level security;

drop policy if exists "Users can view their own Melfy Connect devices" on public.melfy_connect_devices;
create policy "Users can view their own Melfy Connect devices"
  on public.melfy_connect_devices for select
  to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can view their own Melfy Connect syncs" on public.melfy_connect_syncs;
create policy "Users can view their own Melfy Connect syncs"
  on public.melfy_connect_syncs for select
  to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can view their own Melfy Connect messages" on public.melfy_connect_messages;
create policy "Users can view their own Melfy Connect messages"
  on public.melfy_connect_messages for select
  to authenticated using (auth.uid() = user_id);

comment on table public.melfy_connect_devices is 'Trusted companion devices registered to one Melfy user. Device secrets are stored as hashes only.';
comment on table public.melfy_connect_messages is 'Inbound financial SMS records. Original message is encrypted by the Edge Function before storage.';
comment on column public.transactions.source_message_id is 'Melfy Connect message that generated this transaction, if any.';
