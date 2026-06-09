import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { formatDateLong, formatTime } from '@/lib/format';
import type { Reservation, Restaurant } from '@/types/database';

type Props = {
  params: { slug: string };
  searchParams: { id?: string };
};

export const dynamic = 'force-dynamic';

export default async function SuccessPage({ params, searchParams }: Props) {
  if (!searchParams.id) notFound();

  const supabase = createSupabaseAdminClient();
  const [{ data: restaurantRow }, { data: reservationRow }] = await Promise.all([
    supabase
      .from('restaurants')
      .select('*')
      .eq('slug', params.slug)
      .maybeSingle(),
    supabase
      .from('reservations')
      .select('*')
      .eq('id', searchParams.id)
      .maybeSingle(),
  ]);

  if (!restaurantRow || !reservationRow) notFound();

  const restaurant = restaurantRow as Restaurant;
  const reservation = reservationRow as Reservation;
  const pending = reservation.status === 'pending';

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-16">
      <div className="max-w-md w-full rounded-2xl bg-cream-soft border border-charcoal/10 p-7 sm:p-8 text-center shadow-warm">
        <div className="mx-auto mb-5 h-12 w-12 rounded-full bg-olive-soft/40 flex items-center justify-center text-2xl">
          {pending ? '⏳' : '🎉'}
        </div>
        <h1 className="font-serif text-2xl text-charcoal">
          {pending ? 'Solicitud recibida' : '¡Reserva confirmada!'}
        </h1>
        <p className="mt-2 text-charcoal-soft text-sm">
          {pending
            ? 'Te enviaremos un email en cuanto el restaurante valide la disponibilidad.'
            : `Te esperamos en ${restaurant.name}.`}
        </p>

        <div className="mt-6 rounded-2xl bg-cream border border-charcoal/10 p-4 text-left space-y-1">
          <p>
            <span className="text-charcoal-soft text-sm">Restaurante · </span>
            {restaurant.name}
          </p>
          <p className="capitalize">
            <span className="text-charcoal-soft text-sm">Fecha · </span>
            {formatDateLong(reservation.reservation_date)}
          </p>
          <p>
            <span className="text-charcoal-soft text-sm">Hora · </span>
            {formatTime(reservation.reservation_time)}
          </p>
          <p>
            <span className="text-charcoal-soft text-sm">Personas · </span>
            {reservation.people}
          </p>
        </div>

        <Link
          href={`/r/${restaurant.slug}`}
          className="mt-6 inline-flex items-center rounded-2xl border border-charcoal/15 bg-cream px-5 py-3 text-charcoal font-medium hover:bg-cream/70"
        >
          Volver al restaurante
        </Link>
      </div>
    </main>
  );
}
