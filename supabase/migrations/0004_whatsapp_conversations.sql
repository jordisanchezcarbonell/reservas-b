-- Estado de conversaciones de WhatsApp (máquina de estados para crear reservas paso a paso)

do $$ begin
  create type whatsapp_conversation_state as enum (
    'awaiting_date',
    'awaiting_time',
    'awaiting_people',
    'awaiting_name',
    'awaiting_confirmation'
  );
exception when duplicate_object then null; end $$;

create table if not exists whatsapp_conversations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  customer_phone text not null,
  state whatsapp_conversation_state not null,
  draft jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, customer_phone)
);

create index if not exists whatsapp_conversations_by_expiry
  on whatsapp_conversations (expires_at);

drop trigger if exists whatsapp_conversations_set_updated_at on whatsapp_conversations;
create trigger whatsapp_conversations_set_updated_at
  before update on whatsapp_conversations
  for each row execute function set_updated_at();

alter table whatsapp_conversations enable row level security;
