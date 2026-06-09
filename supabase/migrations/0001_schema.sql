-- Schema inicial para la plataforma de reservas
create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type reservation_status as enum (
    'pending', 'confirmed', 'cancelled', 'completed', 'no_show'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type confirmation_mode as enum ('auto', 'manual');
exception when duplicate_object then null; end $$;

-- Restaurantes
create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  phone text,
  whatsapp_phone text,
  address text,
  city text,
  google_maps_url text,
  hero_image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Franjas horarias semanales (plantilla por día de la semana)
create table if not exists reservation_slots (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = domingo
  time time not null,
  max_reservations int not null default 10,
  max_people int not null default 40,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, day_of_week, time)
);

-- Reservas
create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  reservation_date date not null,
  reservation_time time not null,
  people int not null check (people > 0 and people <= 50),
  notes text,
  status reservation_status not null default 'pending',
  confirmation_mode confirmation_mode not null default 'auto',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reservations_by_restaurant_date
  on reservations (restaurant_id, reservation_date, reservation_time);

create index if not exists reservations_by_status
  on reservations (restaurant_id, status);

-- Vinculación usuarios <-> restaurantes
create table if not exists restaurant_users (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner',
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id)
);

-- Trigger para updated_at
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists restaurants_set_updated_at on restaurants;
create trigger restaurants_set_updated_at
  before update on restaurants
  for each row execute function set_updated_at();

drop trigger if exists reservation_slots_set_updated_at on reservation_slots;
create trigger reservation_slots_set_updated_at
  before update on reservation_slots
  for each row execute function set_updated_at();

drop trigger if exists reservations_set_updated_at on reservations;
create trigger reservations_set_updated_at
  before update on reservations
  for each row execute function set_updated_at();
