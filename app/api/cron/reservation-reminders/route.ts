import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { addDaysISO, todayISO } from '@/lib/format';
import { sendReservationReminderWhatsApp } from '@/lib/whatsapp/client';
import { WHATSAPP_TEMPLATES } from '@/lib/whatsapp/templates';
import type { Reservation } from '@/types/database';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const REMINDER_TEMPLATE = WHATSAPP_TEMPLATES.reservationReminderCustomer;

function isAuthorized(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return true;
  const auth = request.headers.get('authorization');
  return auth === `Bearer ${cronSecret}`;
}

type Result = {
  scanned: number;
  sent: number;
  skipped: number;
  failed: number;
};

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const targetDate = addDaysISO(todayISO(), 1);
  const admin = createSupabaseAdminClient();

  const { data: reservations, error } = await admin
    .from('reservations')
    .select('*')
    .eq('status', 'confirmed')
    .eq('reservation_date', targetDate);

  if (error) {
    console.error('[cron:reminders]', error);
    return NextResponse.json({ error: 'query_failed' }, { status: 500 });
  }

  const result: Result = { scanned: 0, sent: 0, skipped: 0, failed: 0 };
  const rows = (reservations ?? []) as Reservation[];

  const restaurantCache = new Map<string, { name: string } | null>();

  for (const reservation of rows) {
    result.scanned += 1;

    const { data: existing } = await admin
      .from('message_logs')
      .select('id')
      .eq('reservation_id', reservation.id)
      .eq('channel', 'whatsapp')
      .eq('template_name', REMINDER_TEMPLATE)
      .eq('status', 'sent')
      .limit(1);

    if (existing && existing.length > 0) {
      result.skipped += 1;
      continue;
    }

    let restaurant = restaurantCache.get(reservation.restaurant_id);
    if (restaurant === undefined) {
      const { data: row } = await admin
        .from('restaurants')
        .select('name')
        .eq('id', reservation.restaurant_id)
        .single();
      restaurant = row as { name: string } | null;
      restaurantCache.set(reservation.restaurant_id, restaurant);
    }

    if (!restaurant) {
      result.failed += 1;
      continue;
    }

    const sendResult = await sendReservationReminderWhatsApp({
      to: reservation.customer_phone,
      vars: {
        customerName: reservation.customer_name,
        restaurantName: restaurant.name,
        reservationDate: reservation.reservation_date,
        reservationTime: reservation.reservation_time,
        people: reservation.people,
      },
    });

    await admin.from('message_logs').insert({
      restaurant_id: reservation.restaurant_id,
      reservation_id: reservation.id,
      channel: 'whatsapp',
      recipient: reservation.customer_phone,
      template_name: REMINDER_TEMPLATE,
      status: sendResult.success ? 'sent' : 'failed',
      provider_message_id: sendResult.messageId ?? null,
      provider_response: sendResult.raw ?? null,
      error_message: sendResult.error ?? null,
    });

    if (sendResult.success) result.sent += 1;
    else result.failed += 1;
  }

  return NextResponse.json({ ok: true, date: targetDate, ...result });
}
