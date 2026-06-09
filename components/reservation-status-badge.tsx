import clsx from 'clsx';
import type { ReservationStatus } from '@/types/database';

const STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  completed: 'Completada',
  no_show: 'No-show',
};

const STATUS_CLASSES: Record<ReservationStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  confirmed: 'bg-olive-soft/40 text-olive-dark border-olive-soft',
  cancelled: 'bg-charcoal/10 text-charcoal-soft border-charcoal/15',
  completed: 'bg-blue-100 text-blue-800 border-blue-200',
  no_show: 'bg-terracotta-soft/40 text-terracotta-dark border-terracotta-soft',
};

export function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        STATUS_CLASSES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
