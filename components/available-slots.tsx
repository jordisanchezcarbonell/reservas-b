'use client';

import clsx from 'clsx';
import type { AvailableSlot } from '@/types/database';

type Props = {
  slots: AvailableSlot[];
  selected: string | null;
  onSelect: (time: string) => void;
  loading?: boolean;
  people: number;
};

export function AvailableSlots({ slots, selected, onSelect, loading, people }: Props) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-charcoal/10 bg-cream-soft p-4 text-sm text-charcoal-soft">
        Buscando huecos…
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-2xl border border-charcoal/10 bg-cream-soft p-4 text-sm text-charcoal-soft">
        Ese día no abrimos. Prueba otra fecha.
      </div>
    );
  }

  const usable = slots.filter((s) => s.available && s.remainingPeople >= people);

  if (usable.length === 0) {
    return (
      <div className="rounded-2xl border border-charcoal/10 bg-cream-soft p-4 text-sm text-charcoal-soft">
        No quedan huecos para {people} personas ese día. Prueba otra fecha o llámanos.
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {slots.map((slot) => {
        const canSelect = slot.available && slot.remainingPeople >= people;
        const isSelected = selected === slot.time;
        return (
          <button
            type="button"
            key={slot.time}
            onClick={() => canSelect && onSelect(slot.time)}
            disabled={!canSelect}
            className={clsx(
              'rounded-2xl px-4 py-2 text-sm font-medium transition',
              isSelected
                ? 'bg-terracotta text-cream'
                : canSelect
                  ? 'bg-cream-soft text-charcoal hover:bg-cream-soft/70 border border-charcoal/10'
                  : 'bg-cream-soft/40 text-charcoal-soft line-through cursor-not-allowed border border-charcoal/5',
            )}
            title={
              !canSelect
                ? slot.remainingReservations < 1
                  ? 'Sin huecos en esta franja'
                  : `Sólo quedan ${slot.remainingPeople} sitios`
                : undefined
            }
          >
            {slot.time}
          </button>
        );
      })}
    </div>
  );
}
