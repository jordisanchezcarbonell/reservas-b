'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useFormState } from 'react-dom';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AvailableSlots } from './available-slots';
import { SubmitButton } from './submit-button';
import { reservationInputSchema, type ReservationInput } from '@/lib/validations';
import { createReservationAction, type CreateReservationState } from '@/lib/reservations';
import { addDaysISO, todayISO } from '@/lib/format';
import type { AvailableSlot } from '@/types/database';

type Props = {
  restaurantId: string;
};

const initialState: CreateReservationState = null;

export function ReservationForm({ restaurantId }: Props) {
  const [state, formAction] = useFormState(createReservationAction, initialState);
  const today = useMemo(() => todayISO(), []);
  const maxDate = useMemo(() => addDaysISO(today, 60), [today]);

  const {
    register,
    setValue,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<ReservationInput>({
    resolver: zodResolver(reservationInputSchema),
    defaultValues: {
      restaurantId,
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      reservationDate: today,
      reservationTime: '',
      people: 2,
      notes: '',
    },
  });

  const reservationDate = watch('reservationDate');
  const people = watch('people');
  const reservationTime = watch('reservationTime');

  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!reservationDate) return;
    const ctrl = new AbortController();
    setLoadingSlots(true);
    fetch(
      `/api/availability?restaurantId=${restaurantId}&date=${reservationDate}`,
      { signal: ctrl.signal },
    )
      .then((r) => r.json())
      .then((data: { slots: AvailableSlot[] }) => {
        setSlots(data.slots ?? []);
        // Si la hora seleccionada ya no es válida, la limpiamos
        if (reservationTime) {
          const stillValid = (data.slots ?? []).find(
            (s) => s.time === reservationTime && s.available && s.remainingPeople >= Number(people || 0),
          );
          if (!stillValid) setValue('reservationTime', '');
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') console.error(err);
      })
      .finally(() => setLoadingSlots(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservationDate, restaurantId]);

  const onSubmit: SubmitHandler<ReservationInput> = (data) => {
    const fd = new FormData();
    fd.set('restaurantId', data.restaurantId);
    fd.set('customerName', data.customerName);
    fd.set('customerPhone', data.customerPhone);
    fd.set('customerEmail', data.customerEmail ?? '');
    fd.set('reservationDate', data.reservationDate);
    fd.set('reservationTime', data.reservationTime);
    fd.set('people', String(data.people));
    fd.set('notes', data.notes ?? '');
    startTransition(() => formAction(fd));
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-2xl bg-cream-soft border border-charcoal/10 p-5 sm:p-6 space-y-5"
    >
      <input type="hidden" {...register('restaurantId')} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha" error={errors.reservationDate?.message}>
          <input
            type="date"
            min={today}
            max={maxDate}
            {...register('reservationDate')}
            className="form-input"
          />
        </Field>

        <Field label="Personas" error={errors.people?.message}>
          <select {...register('people', { valueAsNumber: true })} className="form-input">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? '1 persona' : `${n} personas`}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div>
        <p className="text-sm font-medium text-charcoal mb-2">Hora</p>
        <AvailableSlots
          slots={slots}
          selected={reservationTime || null}
          onSelect={(t) => setValue('reservationTime', t, { shouldValidate: true })}
          loading={loadingSlots}
          people={Number(people || 1)}
        />
        {errors.reservationTime?.message ? (
          <p className="mt-1 text-sm text-terracotta">{errors.reservationTime.message}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tu nombre" error={errors.customerName?.message}>
          <input
            type="text"
            autoComplete="name"
            placeholder="Nombre y apellido"
            {...register('customerName')}
            className="form-input"
          />
        </Field>

        <Field label="Teléfono" error={errors.customerPhone?.message}>
          <input
            type="tel"
            autoComplete="tel"
            placeholder="+34 600 000 000"
            {...register('customerPhone')}
            className="form-input"
          />
        </Field>
      </div>

      <Field label="Email (opcional)" error={errors.customerEmail?.message}>
        <input
          type="email"
          autoComplete="email"
          placeholder="Para enviarte la confirmación"
          {...register('customerEmail')}
          className="form-input"
        />
      </Field>

      <Field label="Comentarios (opcional)" error={errors.notes?.message}>
        <textarea
          rows={3}
          placeholder="Alergias, celebración, mesa exterior…"
          {...register('notes')}
          className="form-input"
        />
      </Field>

      {state && !state.ok ? (
        <div className="rounded-2xl bg-terracotta/10 border border-terracotta/30 px-4 py-3 text-sm text-terracotta-dark">
          {state.error}
        </div>
      ) : null}

      <SubmitButton pending={isPending} pendingLabel="Reservando…" className="w-full">
        Reservar mesa
      </SubmitButton>

      <p className="text-xs text-charcoal-soft text-center">
        Grupos de más de 6 personas requieren confirmación del restaurante.
      </p>
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-charcoal mb-1.5">{label}</span>
      {children}
      {error ? <p className="mt-1 text-sm text-terracotta">{error}</p> : null}
    </label>
  );
}
