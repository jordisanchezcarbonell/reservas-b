import 'server-only';
import { createSupabaseAdminClient } from '../supabase/admin';
import { todayISO } from '../format';
import {
  normalizePhoneE164,
  sendReservationCancelledWhatsApp,
  sendWhatsAppTextMessage,
} from './client';
import { processConversation, type RestaurantContext } from './conversation';
import type { Reservation } from '@/types/database';

export type IncomingMessage = {
  eventId: string;
  fromPhone: string;
  /** "text" o "interactive" (button_reply, list_reply). Otros tipos se ignoran. */
  type: string;
  /**
   * Para mensajes de texto: el body tal cual.
   * Para mensajes interactivos: el `id` del botón o lista pulsada (ej: "date:2026-06-15").
   */
  text: string | null;
  /** display_phone_number de Meta — número del restaurante destino */
  toDisplayPhone: string | null;
};

const FALLBACK_REPLY =
  'No hemos podido procesar tu mensaje. Escribe *hola* para ver el menú.';

async function resolveRestaurant(
  toDisplayPhone: string | null,
): Promise<RestaurantContext | null> {
  const admin = createSupabaseAdminClient();
  const normalized = normalizePhoneE164(toDisplayPhone);

  if (normalized) {
    const { data } = await admin
      .from('restaurants')
      .select('id, name, whatsapp_phone')
      .eq('is_active', true);

    const rows = (data ?? []) as Array<{
      id: string;
      name: string;
      whatsapp_phone: string | null;
    }>;

    const match = rows.find(
      (r) => normalizePhoneE164(r.whatsapp_phone) === normalized,
    );
    if (match) return { id: match.id, name: match.name };
  }

  const { data: fallback } = await admin
    .from('restaurants')
    .select('id, name')
    .eq('is_active', true)
    .limit(2);

  const list = (fallback ?? []) as RestaurantContext[];
  if (list.length === 1) return list[0];
  return null;
}

async function findNextReservationByPhone(
  restaurantId: string,
  fromPhone: string,
): Promise<Reservation | null> {
  const normalized = normalizePhoneE164(fromPhone);
  if (!normalized) return null;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('reservations')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .in('status', ['pending', 'confirmed'])
    .gte('reservation_date', todayISO())
    .order('reservation_date', { ascending: true })
    .order('reservation_time', { ascending: true });

  if (error || !data) return null;

  const match = (data as Reservation[]).find(
    (r) => normalizePhoneE164(r.customer_phone) === normalized,
  );
  return match ?? null;
}

async function cancelExistingReservation(
  restaurant: RestaurantContext,
  fromPhone: string,
): Promise<void> {
  const reservation = await findNextReservationByPhone(restaurant.id, fromPhone);

  if (!reservation) {
    await sendWhatsAppTextMessage({
      to: fromPhone,
      text: 'No encontramos ninguna reserva activa con este número. Si necesitas ayuda, contacta con el restaurante.',
    });
    return;
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('reservations')
    .update({ status: 'cancelled' })
    .eq('id', reservation.id);

  if (error) {
    console.error('[whatsapp:handler:cancel]', error);
    await sendWhatsAppTextWithLog(
      fromPhone,
      'No hemos podido cancelar tu reserva. Contacta con el restaurante.',
    );
    return;
  }

  await sendReservationCancelledWhatsApp({
    to: fromPhone,
    vars: {
      customerName: reservation.customer_name,
      restaurantName: restaurant.name,
      reservationDate: reservation.reservation_date,
      reservationTime: reservation.reservation_time,
      people: reservation.people,
    },
  });
}

async function sendWhatsAppTextWithLog(
  to: string,
  text: string,
): Promise<void> {
  await sendWhatsAppTextMessage({ to, text });
}

export async function handleIncomingMessage(
  message: IncomingMessage,
): Promise<void> {
  if (!message.text) {
    await sendWhatsAppTextMessage({ to: message.fromPhone, text: FALLBACK_REPLY });
    return;
  }

  const restaurant = await resolveRestaurant(message.toDisplayPhone);
  if (!restaurant) {
    console.error(
      '[whatsapp:handler] no se pudo resolver restaurante',
      message.toDisplayPhone,
    );
    await sendWhatsAppTextMessage({
      to: message.fromPhone,
      text: FALLBACK_REPLY,
    });
    return;
  }

  const result = await processConversation({
    restaurant,
    fromPhone: message.fromPhone,
    text: message.text,
  });

  if (result.type === 'cancel_reservation') {
    await cancelExistingReservation(restaurant, message.fromPhone);
  }
}
