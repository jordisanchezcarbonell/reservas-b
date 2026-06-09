'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { addDaysISO, formatDateLong, todayISO } from '@/lib/format';

export function DateFilter({ date }: { date: string }) {
  const router = useRouter();
  const params = useSearchParams();

  const navigate = (newDate: string) => {
    const next = new URLSearchParams(params.toString());
    next.set('date', newDate);
    router.push(`/dashboard/reservations?${next.toString()}`);
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-cream-soft border border-charcoal/10 p-3">
      <button
        type="button"
        onClick={() => navigate(addDaysISO(date, -1))}
        className="rounded-xl px-3 py-2 text-sm font-medium bg-cream hover:bg-cream/70 border border-charcoal/10"
      >
        ← Día anterior
      </button>

      <div className="flex flex-col items-center gap-1">
        <p className="text-sm font-medium text-charcoal capitalize">
          {formatDateLong(date)}
        </p>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => navigate(e.target.value)}
            className="rounded-xl border border-charcoal/15 bg-cream px-2 py-1 text-sm"
          />
          {date !== todayISO() ? (
            <button
              type="button"
              onClick={() => navigate(todayISO())}
              className="text-sm text-terracotta hover:underline"
            >
              Hoy
            </button>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate(addDaysISO(date, 1))}
        className="rounded-xl px-3 py-2 text-sm font-medium bg-cream hover:bg-cream/70 border border-charcoal/10"
      >
        Día siguiente →
      </button>
    </div>
  );
}
