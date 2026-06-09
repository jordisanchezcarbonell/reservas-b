import { ReservationStatusBadge } from './reservation-status-badge';
import { formatTime } from '@/lib/format';
import {
  confirmReservationAction,
  cancelReservationAction,
  completeReservationAction,
  noShowReservationAction,
} from '@/lib/reservations';
import type { Reservation } from '@/types/database';

export function ReservationCard({ reservation }: { reservation: Reservation }) {
  const { status } = reservation;

  return (
    <article className="rounded-2xl bg-cream border border-charcoal/10 p-4 sm:p-5 shadow-warm">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="font-serif text-2xl text-charcoal leading-none">
            {formatTime(reservation.reservation_time)}
          </p>
          <p className="mt-1 text-charcoal font-medium">
            {reservation.customer_name}
            <span className="text-charcoal-soft font-normal">
              {' '}· {reservation.people === 1 ? '1 persona' : `${reservation.people} personas`}
            </span>
          </p>
          <p className="text-sm text-charcoal-soft mt-0.5">
            <a href={`tel:${reservation.customer_phone}`} className="hover:underline">
              {reservation.customer_phone}
            </a>
            {reservation.customer_email ? (
              <>
                {' '}·{' '}
                <a href={`mailto:${reservation.customer_email}`} className="hover:underline">
                  {reservation.customer_email}
                </a>
              </>
            ) : null}
          </p>
          {reservation.notes ? (
            <p className="mt-2 text-sm text-charcoal-soft italic">
              “{reservation.notes}”
            </p>
          ) : null}
        </div>
        <ReservationStatusBadge status={status} />
      </div>

      {status === 'pending' ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton action={confirmReservationAction} id={reservation.id} variant="primary">
            Confirmar
          </ActionButton>
          <ActionButton action={cancelReservationAction} id={reservation.id} variant="ghost">
            Cancelar
          </ActionButton>
        </div>
      ) : null}

      {status === 'confirmed' ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton action={completeReservationAction} id={reservation.id} variant="secondary">
            Completada
          </ActionButton>
          <ActionButton action={noShowReservationAction} id={reservation.id} variant="ghost">
            No-show
          </ActionButton>
          <ActionButton action={cancelReservationAction} id={reservation.id} variant="ghost">
            Cancelar
          </ActionButton>
        </div>
      ) : null}
    </article>
  );
}

type ActionVariant = 'primary' | 'secondary' | 'ghost';

const VARIANT_CLASSES: Record<ActionVariant, string> = {
  primary: 'bg-terracotta text-cream hover:bg-terracotta-dark',
  secondary: 'bg-olive text-cream hover:bg-olive-dark',
  ghost: 'bg-cream-soft text-charcoal hover:bg-cream-soft/70 border border-charcoal/10',
};

function ActionButton({
  action,
  id,
  variant,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  variant: ActionVariant;
  children: React.ReactNode;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className={`rounded-2xl px-4 py-2 text-sm font-medium transition ${VARIANT_CLASSES[variant]}`}
      >
        {children}
      </button>
    </form>
  );
}
