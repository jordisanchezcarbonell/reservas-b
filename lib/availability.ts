import 'server-only';
import { createSupabaseAdminClient } from './supabase/admin';
import { dayOfWeekFromISO } from './format';
import type { AvailableSlot } from '@/types/database';

const ACTIVE_STATUSES = ['pending', 'confirmed'] as const;

/**
 * Devuelve todas las franjas configuradas para la fecha indicada, con
 * la capacidad restante calculada en base a reservas activas
 * (pending + confirmed). Las cancelled / completed / no_show no cuentan.
 */
export async function getAvailableSlots(
  restaurantId: string,
  dateISO: string,
): Promise<AvailableSlot[]> {
  const supabase = createSupabaseAdminClient();
  const dow = dayOfWeekFromISO(dateISO);

  const [slotsRes, reservationsRes] = await Promise.all([
    supabase
      .from('reservation_slots')
      .select('time, max_reservations, max_people')
      .eq('restaurant_id', restaurantId)
      .eq('day_of_week', dow)
      .eq('is_active', true)
      .order('time'),
    supabase
      .from('reservations')
      .select('reservation_time, people')
      .eq('restaurant_id', restaurantId)
      .eq('reservation_date', dateISO)
      .in('status', ACTIVE_STATUSES as unknown as string[]),
  ]);

  if (slotsRes.error) throw slotsRes.error;
  if (reservationsRes.error) throw reservationsRes.error;

  type SlotRow = { time: string; max_reservations: number; max_people: number };
  type ResRow = { reservation_time: string; people: number };

  const slots = (slotsRes.data ?? []) as SlotRow[];
  const reservations = (reservationsRes.data ?? []) as ResRow[];

  const byTime = new Map<string, { count: number; people: number }>();
  for (const r of reservations) {
    const key = normalizeTime(r.reservation_time);
    const acc = byTime.get(key) ?? { count: 0, people: 0 };
    acc.count += 1;
    acc.people += r.people;
    byTime.set(key, acc);
  }

  return slots.map((slot) => {
    const key = normalizeTime(slot.time);
    const used = byTime.get(key) ?? { count: 0, people: 0 };
    const remainingReservations = Math.max(0, slot.max_reservations - used.count);
    const remainingPeople = Math.max(0, slot.max_people - used.people);
    return {
      time: key,
      remainingReservations,
      remainingPeople,
      available: remainingReservations > 0 && remainingPeople > 0,
    };
  });
}

/**
 * Comprueba que cabe una reserva de N personas en la franja indicada.
 * Lanza Error si no hay disponibilidad. Diseñado para ser invocado
 * justo antes del insert.
 */
export async function assertSlotCapacity(
  restaurantId: string,
  dateISO: string,
  timeISO: string,
  people: number,
): Promise<void> {
  const slots = await getAvailableSlots(restaurantId, dateISO);
  const target = slots.find((s) => s.time === normalizeTime(timeISO));
  if (!target) {
    throw new Error('La franja seleccionada no está disponible.');
  }
  if (target.remainingReservations < 1) {
    throw new Error('Esta franja ya no admite más reservas.');
  }
  if (target.remainingPeople < people) {
    throw new Error('No hay sitio para tantas personas en esta franja.');
  }
}

function normalizeTime(t: string): string {
  return t.slice(0, 5);
}
