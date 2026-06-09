import 'server-only';
import { createSupabaseAdminClient } from '../supabase/admin';
import { sendReservationEmail, type EmailType } from '../email';
import {
  sendReservationConfirmedWhatsApp,
  sendReservationCancelledWhatsApp,
  sendNewReservationToRestaurantWhatsApp,
} from '../whatsapp/client';
import { WHATSAPP_TEMPLATES } from '../whatsapp/templates';
import type {
  MessageChannel,
  MessageStatus,
  Reservation,
} from '@/types/database';
import type { WhatsAppResult } from '../whatsapp/types';

type RestaurantContext = {
  id: string;
  name: string;
  slug: string;
  whatsapp_phone: string | null;
  phone: string | null;
};

export type ReservationEvent = 'created' | 'confirmed' | 'cancelled';

type Vars = {
  customerName: string;
  restaurantName: string;
  reservationDate: string;
  reservationTime: string;
  people: number;
  reservationManageUrl?: string;
  restaurantPhone?: string;
};

async function logMessage(entry: {
  restaurantId: string | null;
  reservationId: string | null;
  channel: MessageChannel;
  recipient: string;
  templateName: string | null;
  status: MessageStatus;
  providerMessageId?: string | null;
  providerResponse?: unknown;
  errorMessage?: string | null;
}): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    await admin.from('message_logs').insert({
      restaurant_id: entry.restaurantId,
      reservation_id: entry.reservationId,
      channel: entry.channel,
      recipient: entry.recipient,
      template_name: entry.templateName,
      status: entry.status,
      provider_message_id: entry.providerMessageId ?? null,
      provider_response: entry.providerResponse ?? null,
      error_message: entry.errorMessage ?? null,
    });
  } catch (err) {
    console.error('[notifications:log]', err);
  }
}

function buildManageUrl(reservation: Reservation): string | undefined {
  const base =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (!base) return undefined;
  return `${base.replace(/\/$/, '')}/dashboard/reservations?date=${reservation.reservation_date}#${reservation.id}`;
}

function buildVars(
  reservation: Reservation,
  restaurant: RestaurantContext,
): Vars {
  return {
    customerName: reservation.customer_name,
    restaurantName: restaurant.name,
    reservationDate: reservation.reservation_date,
    reservationTime: reservation.reservation_time,
    people: reservation.people,
    reservationManageUrl: buildManageUrl(reservation),
    restaurantPhone: restaurant.phone ?? undefined,
  };
}

async function sendEmailSafely(args: {
  reservation: Reservation;
  restaurant: RestaurantContext;
  emailType: EmailType;
}): Promise<void> {
  const { reservation, restaurant, emailType } = args;
  if (!reservation.customer_email) return;

  try {
    await sendReservationEmail({
      to: reservation.customer_email,
      type: emailType,
      vars: {
        customerName: reservation.customer_name,
        restaurantName: restaurant.name,
        reservationDate: reservation.reservation_date,
        reservationTime: reservation.reservation_time,
        people: reservation.people,
      },
    });
    await logMessage({
      restaurantId: restaurant.id,
      reservationId: reservation.id,
      channel: 'email',
      recipient: reservation.customer_email,
      templateName: `email_${emailType}`,
      status: 'sent',
    });
  } catch (err) {
    await logMessage({
      restaurantId: restaurant.id,
      reservationId: reservation.id,
      channel: 'email',
      recipient: reservation.customer_email,
      templateName: `email_${emailType}`,
      status: 'failed',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  }
}

async function sendWhatsAppSafely(args: {
  reservationId: string | null;
  restaurantId: string | null;
  recipient: string | null | undefined;
  templateName: string;
  send: () => Promise<WhatsAppResult>;
}): Promise<void> {
  const { reservationId, restaurantId, recipient, templateName, send } = args;
  if (!recipient) return;

  let result: WhatsAppResult;
  try {
    result = await send();
  } catch (err) {
    result = {
      success: false,
      provider: 'whatsapp',
      error: err instanceof Error ? err.message : 'unknown',
    };
  }

  await logMessage({
    restaurantId,
    reservationId,
    channel: 'whatsapp',
    recipient,
    templateName,
    status: result.success ? 'sent' : 'failed',
    providerMessageId: result.messageId ?? null,
    providerResponse: result.raw ?? null,
    errorMessage: result.error ?? null,
  });
}

async function fetchRestaurant(
  restaurantId: string,
): Promise<RestaurantContext | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('restaurants')
    .select('id, name, slug, whatsapp_phone, phone')
    .eq('id', restaurantId)
    .single();
  if (error || !data) return null;
  return data as RestaurantContext;
}

export async function sendReservationNotifications(args: {
  reservation: Reservation;
  event: ReservationEvent;
}): Promise<void> {
  const { reservation, event } = args;

  const restaurant = await fetchRestaurant(reservation.restaurant_id);
  if (!restaurant) {
    console.error(
      '[notifications] restaurante no encontrado',
      reservation.restaurant_id,
    );
    return;
  }

  const vars = buildVars(reservation, restaurant);
  const tasks: Array<Promise<void>> = [];

  if (event === 'created') {
    if (reservation.status === 'confirmed') {
      tasks.push(
        sendEmailSafely({
          reservation,
          restaurant,
          emailType: 'confirmed',
        }),
        sendWhatsAppSafely({
          reservationId: reservation.id,
          restaurantId: restaurant.id,
          recipient: reservation.customer_phone,
          templateName: WHATSAPP_TEMPLATES.reservationConfirmedCustomer,
          send: () =>
            sendReservationConfirmedWhatsApp({
              to: reservation.customer_phone,
              vars,
            }),
        }),
      );
    } else {
      tasks.push(
        sendEmailSafely({
          reservation,
          restaurant,
          emailType: 'request_received',
        }),
      );
    }

    tasks.push(
      sendWhatsAppSafely({
        reservationId: reservation.id,
        restaurantId: restaurant.id,
        recipient: restaurant.whatsapp_phone,
        templateName: WHATSAPP_TEMPLATES.reservationCreatedRestaurant,
        send: () =>
          sendNewReservationToRestaurantWhatsApp({
            to: restaurant.whatsapp_phone!,
            vars,
          }),
      }),
    );
  }

  if (event === 'confirmed') {
    tasks.push(
      sendEmailSafely({
        reservation,
        restaurant,
        emailType: 'confirmed',
      }),
      sendWhatsAppSafely({
        reservationId: reservation.id,
        restaurantId: restaurant.id,
        recipient: reservation.customer_phone,
        templateName: WHATSAPP_TEMPLATES.reservationConfirmedCustomer,
        send: () =>
          sendReservationConfirmedWhatsApp({
            to: reservation.customer_phone,
            vars,
          }),
      }),
    );
  }

  if (event === 'cancelled') {
    tasks.push(
      sendEmailSafely({
        reservation,
        restaurant,
        emailType: 'cancelled',
      }),
      sendWhatsAppSafely({
        reservationId: reservation.id,
        restaurantId: restaurant.id,
        recipient: reservation.customer_phone,
        templateName: WHATSAPP_TEMPLATES.reservationCancelledCustomer,
        send: () =>
          sendReservationCancelledWhatsApp({
            to: reservation.customer_phone,
            vars,
          }),
      }),
    );
  }

  await Promise.allSettled(tasks);
}
