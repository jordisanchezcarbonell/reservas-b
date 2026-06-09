-- Datos demo: Casa Brava
insert into restaurants (
  name, slug, description, phone, whatsapp_phone,
  address, city, google_maps_url, hero_image_url, is_active
) values (
  'Casa Brava',
  'casa-brava',
  'Restaurante mediterráneo de barrio con cocina casera, producto fresco y ambiente familiar.',
  '+34 600 000 000',
  '+34 600 000 000',
  'Carrer de Mallorca 123',
  'Barcelona',
  'https://maps.google.com',
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1600&q=80',
  true
) on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  phone = excluded.phone,
  whatsapp_phone = excluded.whatsapp_phone,
  address = excluded.address,
  city = excluded.city,
  google_maps_url = excluded.google_maps_url,
  hero_image_url = excluded.hero_image_url,
  is_active = excluded.is_active;

-- Franjas: comidas (13:00-14:30) y cenas (20:00-22:00) los 7 días
-- 0 = domingo, 1 = lunes, ..., 6 = sábado
with r as (select id from restaurants where slug = 'casa-brava'),
     days as (select generate_series(0, 6) as dow),
     times as (
       select unnest(array[
         '13:00'::time, '13:30'::time, '14:00'::time, '14:30'::time,
         '20:00'::time, '20:30'::time, '21:00'::time, '21:30'::time, '22:00'::time
       ]) as t
     )
insert into reservation_slots (
  restaurant_id, day_of_week, time, max_reservations, max_people, is_active
)
select r.id, days.dow, times.t, 10, 40, true
from r, days, times
on conflict (restaurant_id, day_of_week, time) do nothing;

-- IMPORTANTE: tras crear el usuario en Supabase Auth Dashboard
-- (Authentication > Users > Add user), ejecuta el siguiente snippet
-- sustituyendo <USER_UUID> por el id del usuario creado:
--
--   insert into restaurant_users (restaurant_id, user_id, role)
--   values (
--     (select id from restaurants where slug = 'casa-brava'),
--     '<USER_UUID>',
--     'owner'
--   );
