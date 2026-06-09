-- Row Level Security
alter table restaurants enable row level security;
alter table reservation_slots enable row level security;
alter table reservations enable row level security;
alter table restaurant_users enable row level security;

-- Lectura pública de restaurantes activos
drop policy if exists "public_read_active_restaurants" on restaurants;
create policy "public_read_active_restaurants"
  on restaurants for select
  using (is_active = true);

-- Lectura pública de franjas activas (necesario para cálculo de disponibilidad en cliente/edge)
drop policy if exists "public_read_active_slots" on reservation_slots;
create policy "public_read_active_slots"
  on reservation_slots for select
  using (is_active = true);

-- Dueños del restaurante pueden leer sus reservas
drop policy if exists "owner_read_reservations" on reservations;
create policy "owner_read_reservations"
  on reservations for select
  using (
    exists (
      select 1 from restaurant_users ru
      where ru.restaurant_id = reservations.restaurant_id
        and ru.user_id = auth.uid()
    )
  );

-- El usuario puede leer sus propias vinculaciones
drop policy if exists "owner_read_restaurant_users" on restaurant_users;
create policy "owner_read_restaurant_users"
  on restaurant_users for select
  using (user_id = auth.uid());

-- Dueños del restaurante pueden leer sus franjas (incluso si están inactivas)
drop policy if exists "owner_read_all_slots" on reservation_slots;
create policy "owner_read_all_slots"
  on reservation_slots for select
  using (
    exists (
      select 1 from restaurant_users ru
      where ru.restaurant_id = reservation_slots.restaurant_id
        and ru.user_id = auth.uid()
    )
  );

-- Inserciones y updates las gestiona el service role desde server actions
-- (no se exponen políticas de insert/update para anon o authenticated)
