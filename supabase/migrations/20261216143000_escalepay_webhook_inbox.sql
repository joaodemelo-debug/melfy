-- Temporary inbox for EscalePay webhook contract testing.
-- This migration deliberately does NOT activate subscriptions until the provider payload is verified.
create table if not exists public.escalepay_webhook_events (
  id uuid primary key default gen_random_uuid(),
  received_at timestamptz not null default now(),
  event_type text,
  provider_event_id text,
  payload jsonb not null,
  processing_status text not null default 'received'
    check (processing_status in ('received', 'processed', 'ignored', 'failed')),
  processing_note text
);

create index if not exists escalepay_webhook_events_received_at_idx
  on public.escalepay_webhook_events (received_at desc);

alter table public.escalepay_webhook_events enable row level security;
-- No client policies: only the Edge Function service-role client may read/write this inbox.
