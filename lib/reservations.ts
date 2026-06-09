'use server';

import 'server-only';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createSupabaseAdminClient } from './supabase/admin';
import { createSupabaseServerClient } from './supabase/server';
import { assertSlotCapacity } from './availability';
import { sendReservationNotifications } from './notifications/send-reservation-notifications';
import { reservationInputSchema } from './validations';
import type { Reservation, ReservationStatus } from '@/types/database';

type RestaurantSummary = { id: string; name: string; slug: string };

async function getRestaurantById(id: string): Promise<RestaurantSummary> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('restaurants')
    .select('id, name, slug')
    .eq('id', id)
    .single();
  if (error || !data) throw new Error('Restaurante no encontrado');
  return data as RestaurantSummary;
}

async function getReservationByIdOrThrow(id: string): Promise<Reservation> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('reservations')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !data) throw new Error('Reserva no encontrada');
  return data as Reservation;
}

async function requireOwnerOfRestaurant(restaurantId: string) {
  const supabase = createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('No autenticado');

  const { data, error } = await supabase
    .from('restaurant_users')
    .select('id')
    .eq('restaurant_id', restaurantId)
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (error || !data) throw new Error('No autorizado');
}

export type CreateReservationState =
  | { ok: true }
  | { ok: false; error: string }
  | null;

export async function createReservationAction(
  _prev: CreateReservationState,
  formData: FormData,
): Promise<CreateReservationState> {
  const raw = {
    restaurantId: formData.get('restaurantId'),
    customerName: formData.get('customerName'),
    customerPhone: formData.get('customerPhone'),
    customerEmail: formData.get('customerEmail') || '',
    reservationDate: formData.get('reservationDate'),
    reservationTime: formData.get('reservationTime'),
    people: formData.get('people'),
    notes: formData.get('notes') || '',
  };

  const parsed = reservationInputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos no válidos' };
  }
  const input = parsed.data;

  let restaurant: RestaurantSummary;
  try {
    restaurant = await getRestaurantById(input.restaurantId);
  } catch {
    return { ok: false, error: 'Restaurante no encontrado' };
  }

  try {
    await assertSlotCapacity(
      input.restaurantId,
      input.reservationDate,
      input.reservationTime,
      input.people,
    );
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Sin disponibilidad',
    };
  }

  const autoConfirm = input.people <= 6;
  const status: ReservationStatus = autoConfirm ? 'confirmed' : 'pending';

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('reservations')
    .insert({
      restaurant_id: input.restaurantId,
      customer_name: input.customerName,
      customer_phone: input.customerPhone,
      customer_email: input.customerEmail || null,
      reservation_date: input.reservationDate,
      reservation_time: input.reservationTime,
      people: input.people,
      notes: input.notes || null,
      status,
      confirmation_mode: autoConfirm ? 'auto' : 'manual',
    })
    .select('*')
    .single();

  if (error || !data) {
    console.error('[reservation:create]', error);
    return { ok: false, error: 'No se pudo crear la reserva' };
  }

  const reservation = data as Reservation;

  await sendReservationNotifications({
    reservation,
    event: 'created',
  });

  revalidatePath(`/r/${restaurant.slug}`);
  redirect(`/r/${restaurant.slug}/success?id=${reservation.id}`);
}

async function updateReservationStatus(
  reservationId: string,
  newStatus: ReservationStatus,
  notify?: 'confirmed' | 'cancelled',
) {
  const reservation = await getReservationByIdOrThrow(reservationId);
  await requireOwnerOfRestaurant(reservation.restaurant_id);

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('reservations')
    .update({ status: newStatus })
    .eq('id', reservationId)
    .select('*')
    .single();

  if (error || !data) {
    console.error('[reservation:update]', error);
    throw new Error('No se pudo actualizar la reserva');
  }

  if (notify) {
    await sendReservationNotifications({
      reservation: data as Reservation,
      event: notify,
    });
  }

  revalidatePath('/dashboard/reservations');
}

export async function confirmReservationAction(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  await updateReservationStatus(id, 'confirmed', 'confirmed');
}

export async function cancelReservationAction(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  await updateReservationStatus(id, 'cancelled', 'cancelled');
}

export async function completeReservationAction(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  await updateReservationStatus(id, 'completed');
}

export async function noShowReservationAction(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  await updateReservationStatus(id, 'no_show');
}
