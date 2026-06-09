-- Capa de notificaciones multicanal (email, whatsapp) y eventos entrantes de WhatsApp

-- Enums
do $$ begin
  create type message_channel as enum ('email', 'whatsapp');
exception when duplicate_object then null; end $$;

do $$ begin
  create type message_status as enum ('pending', 'sent', 'delivered', 'failed', 'read');
exception when duplicate_object then null; end $$;

-- Log de mensajes salientes (email + whatsapp)
create table if not exists message_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants(id) on delete set null,
  reservation_id uuid references reservations(id) on delete set null,
  channel message_channel not null,
  recipient text not null,
  template_name text,
  status message_status not null default 'pending',
  provider_message_id text,
  provider_response jsonb,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists message_logs_by_reservation
  on message_logs (reservation_id);

create index if not exists message_logs_by_restaurant_created
  on message_logs (restaurant_id, created_at desc);

create index if not exists message_logs_dedupe_reminder
  on message_logs (reservation_id, channel, template_name, status);

-- Eventos entrantes de WhatsApp (mensajes y estados)
create table if not exists whatsapp_events (
  id uuid primary key default gen_random_uuid(),
  event_id text unique,
  from_phone text,
  message_type text,
  message_text text,
  payload jsonb not null,
  processed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_events_unprocessed
  on whatsapp_events (processed, created_at);

-- RLS: acceso solo vía service role desde el backend
alter table message_logs enable row level security;
alter table whatsapp_events enable row level security;
