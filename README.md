# Reservas

MVP de plataforma de reservas online para restaurantes pequeños. Página pública por restaurante, formulario con disponibilidad por franjas, panel privado para gestionar reservas y emails automáticos.

> Stack: Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Postgres + Auth) · React Hook Form + Zod · Resend (opcional).

## Demo rápida

1. Configura Supabase (ver más abajo) y crea `.env.local`.
2. `npm install`
3. `npm run dev`
4. Abre [http://localhost:3000/r/casa-brava](http://localhost:3000/r/casa-brava) para la web pública.
5. Abre [http://localhost:3000/login](http://localhost:3000/login) para el panel.

## Setup paso a paso

### 1) Proyecto Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **Project Settings → API** copia:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` (¡secreto!) → `SUPABASE_SERVICE_ROLE_KEY`
3. En **SQL Editor**, pega y ejecuta en orden:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_rls.sql`
   3. `supabase/seed.sql`

### 2) Usuario para el panel

1. En **Authentication → Users → Add user**, crea un usuario con email + password.
2. Copia su `UUID`.
3. En **SQL Editor**, ejecuta:

   ```sql
   insert into restaurant_users (restaurant_id, user_id, role)
   values (
     (select id from restaurants where slug = 'casa-brava'),
     '<USER_UUID>',
     'owner'
   );
   ```

### 3) Variables de entorno

```bash
cp .env.example .env.local
```

Rellena los valores y, si quieres emails reales, añade `RESEND_API_KEY` y `RESEND_FROM_EMAIL`. Sin `RESEND_API_KEY` los emails se loguean por consola — útil para demo.

### 4) Arranque

```bash
npm install
npm run dev
```

## Flujo de prueba

### Pública (cliente)

- `/r/casa-brava` — ver hero, info, formulario.
- Elige fecha + número de personas → verás solo las horas con cupo.
- Reserva para **4 personas** → estado `confirmed`, email `confirmed`.
- Reserva para **8 personas** → estado `pending`, email `request_received`.
- Sigue reservando hasta agotar `max_reservations=10` o `max_people=40` → la hora desaparece.

### Panel (restaurante)

- `/login` — entra con el usuario creado.
- `/dashboard/reservations` — listado del día, filtros por fecha.
- Acciones por estado:
  - **Pendiente** → Confirmar / Cancelar.
  - **Confirmada** → Completada / No-show / Cancelar.
- Cancelar libera cupo automáticamente (la reserva sale del conteo).
- Confirmar/Cancelar dispara email al cliente (si dejó email).

## Estructura

```
app/
  r/[slug]/                  # Página pública + success
  dashboard/                 # Panel privado (login obligatorio)
  login/                     # Login Supabase
  auth/callback/             # Callback OAuth (futuro)
  api/availability/          # Endpoint de huecos
components/                  # UI compartida
lib/
  supabase/                  # Clientes (browser, server, admin)
  reservations.ts            # Server actions
  availability.ts            # Cálculo de huecos
  email.ts                   # Capa Resend + mock
  validations.ts             # Schemas Zod
types/database.ts            # Tipos de dominio
supabase/
  migrations/                # Schema + RLS
  seed.sql                   # Datos demo
```

## Reglas de negocio

- Disponibilidad se valida siempre en backend (`assertSlotCapacity`).
- Una franja está disponible si está activa, hay reservas restantes (`max_reservations - usadas`) y hay sitios restantes (`max_people - personas_acumuladas`).
- Cuentan para el cupo: `pending` + `confirmed`. No cuentan: `cancelled`, `completed`, `no_show`.
- Reservas de ≤ 6 personas se auto-confirman; > 6 quedan `pending` hasta que el restaurante las confirme.

## Despliegue en Vercel

1. Push del repo a GitHub.
2. Importa en Vercel.
3. Añade las 4–5 variables de entorno (mismas de `.env.local`).
4. Deploy. No requiere config adicional.

## Roadmap (siguiente iteración)

- Edición de franjas y horarios desde el panel.
- Recordatorio por email/SMS 24h antes.
- WhatsApp templates oficiales (Twilio / Meta).
- Multi-restaurante por usuario con selector.
- Reportes (ocupación, cancelaciones, no-shows).
