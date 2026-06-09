import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DateFilter } from '@/components/date-filter';
import { ReservationCard } from '@/components/reservation-card';
import { ReservationStatusBadge } from '@/components/reservation-status-badge';
import { todayISO } from '@/lib/format';
import type { Reservation, ReservationStatus } from '@/types/database';

export const dynamic = 'force-dynamic';

const STATUS_ORDER: ReservationStatus[] = [
  'pending',
  'confirmed',
  'completed',
  'no_show',
  'cancelled',
];

type Props = { searchParams: { date?: string } };

export default async function ReservationsPage({ searchParams }: Props) {
  const date =
    searchParams.date && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date)
      ? searchParams.date
      : todayISO();

  const supabase = createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect('/login');

  const { data: link } = await supabase
    .from('restaurant_users')
    .select('restaurant_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!link) redirect('/dashboard');
  const restaurantId = (link as { restaurant_id: string }).restaurant_id;

  const { data: rows, error } = await supabase
    .from('reservations')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('reservation_date', date)
    .order('reservation_time', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) console.error('[reservations:list]', error);

  const reservations = (rows ?? []) as Reservation[];
  const grouped = groupByStatus(reservations);
  const summary = summarize(reservations);

  return (
    <main className="mx-auto max-w-5xl px-5 py-6 space-y-6">
      <DateFilter date={date} />

      <SummaryBar summary={summary} />

      {reservations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-charcoal/15 bg-cream-soft p-10 text-center">
          <p className="font-serif text-xl text-charcoal">Sin reservas para este día</p>
          <p className="mt-1 text-sm text-charcoal-soft">
            Cuando lleguen, aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {STATUS_ORDER.map((status) => {
            const items = grouped.get(status);
            if (!items || items.length === 0) return null;
            return (
              <section key={status} className="space-y-3">
                <div className="flex items-center gap-2">
                  <ReservationStatusBadge status={status} />
                  <span className="text-sm text-charcoal-soft">
                    {items.length} {items.length === 1 ? 'reserva' : 'reservas'}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {items.map((reservation) => (
                    <ReservationCard
                      key={reservation.id}
                      reservation={reservation}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}

function groupByStatus(reservations: Reservation[]) {
  const map = new Map<ReservationStatus, Reservation[]>();
  for (const r of reservations) {
    const arr = map.get(r.status) ?? [];
    arr.push(r);
    map.set(r.status, arr);
  }
  return map;
}

type Summary = {
  total: number;
  totalPeople: number;
  pending: number;
  confirmed: number;
  cancelled: number;
};

function summarize(reservations: Reservation[]): Summary {
  return reservations.reduce<Summary>(
    (acc, r) => {
      if (r.status === 'cancelled') {
        acc.cancelled += 1;
        return acc;
      }
      acc.total += 1;
      acc.totalPeople += r.people;
      if (r.status === 'pending') acc.pending += 1;
      if (r.status === 'confirmed') acc.confirmed += 1;
      return acc;
    },
    { total: 0, totalPeople: 0, pending: 0, confirmed: 0, cancelled: 0 },
  );
}

function SummaryBar({ summary }: { summary: Summary }) {
  const stats = [
    { label: 'Reservas activas', value: summary.total },
    { label: 'Comensales', value: summary.totalPeople },
    { label: 'Pendientes', value: summary.pending },
    { label: 'Confirmadas', value: summary.confirmed },
    { label: 'Canceladas', value: summary.cancelled },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
      {stats.map((s) => (
        <div
          key={s.label}
          className="rounded-2xl bg-cream-soft border border-charcoal/10 p-3"
        >
          <p className="text-xs uppercase tracking-wider text-charcoal-soft">
            {s.label}
          </p>
          <p className="font-serif text-2xl text-charcoal mt-1">{s.value}</p>
        </div>
      ))}
    </div>
  );
}
