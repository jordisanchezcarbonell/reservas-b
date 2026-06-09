import 'server-only';
import { createSupabaseAdminClient } from '../supabase/admin';
import { assertSlotCapacity, getAvailableSlots } from '../availability';
import {
  addDaysISO,
  formatDateLong,
  formatDateMedium,
  formatMonth,
  formatTime,
  todayISO,
} from '../format';
import { sendReservationNotifications } from '../notifications/send-reservation-notifications';
import {
  sendWhatsAppInteractiveButtons,
  sendWhatsAppInteractiveList,
  sendWhatsAppTextMessage,
} from './client';
import {
  parseAffirmative,
  parseDateES,
  parseNegative,
  parsePeople,
  parseTime,
} from './parsers';
import type { ListSection } from './types';
import type { Reservation } from '@/types/database';

const CONVERSATION_TTL_MINUTES = 30;

export type ConversationState =
  | 'awaiting_date'
  | 'awaiting_time'
  | 'awaiting_people'
  | 'awaiting_name'
  | 'awaiting_confirmation';

export type ConversationDraft = {
  reservation_date?: string;
  reservation_time?: string;
  people?: number;
  customer_name?: string;
};

type ConversationRow = {
  id: string;
  restaurant_id: string;
  customer_phone: string;
  state: ConversationState;
  draft: ConversationDraft;
  expires_at: string;
};

export type RestaurantContext = {
  id: string;
  name: string;
};

export type ProcessResult =
  | { type: 'handled' }
  | { type: 'cancel_reservation' };

// ─────────────────────────────────────────────────────────────────────────────
// Persistencia
// ─────────────────────────────────────────────────────────────────────────────

function expiresAtISO(): string {
  return new Date(Date.now() + CONVERSATION_TTL_MINUTES * 60_000).toISOString();
}

async function fetchActiveConversation(
  restaurantId: string,
  phone: string,
): Promise<ConversationRow | null> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from('whatsapp_conversations')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('customer_phone', phone)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  return (data as ConversationRow | null) ?? null;
}

async function upsertConversation(
  restaurantId: string,
  phone: string,
  state: ConversationState,
  draft: ConversationDraft,
): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin.from('whatsapp_conversations').upsert(
    {
      restaurant_id: restaurantId,
      customer_phone: phone,
      state,
      draft,
      expires_at: expiresAtISO(),
    },
    { onConflict: 'restaurant_id,customer_phone' },
  );
}

async function clearConversation(
  restaurantId: string,
  phone: string,
): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin
    .from('whatsapp_conversations')
    .delete()
    .eq('restaurant_id', restaurantId)
    .eq('customer_phone', phone);
}

// ─────────────────────────────────────────────────────────────────────────────
// Parsers: interactivos primero, texto libre como fallback
// ─────────────────────────────────────────────────────────────────────────────

function parseDateInput(text: string): string | null {
  if (text.startsWith('date:')) return text.slice(5);
  return parseDateES(text);
}

function parseTimeInput(text: string): string | null {
  if (text.startsWith('time:')) return text.slice(5);
  return parseTime(text);
}

function parsePeopleInput(text: string): number | null {
  if (text.startsWith('people:')) {
    const n = parseInt(text.slice(7), 10);
    if (n >= 1 && n <= 20) return n;
    return null;
  }
  return parsePeople(text);
}

function isConfirmYes(text: string): boolean {
  return text === 'confirm:yes' || parseAffirmative(text);
}
function isConfirmNo(text: string): boolean {
  return text === 'confirm:no' || parseNegative(text);
}
function isConfirmChange(text: string): boolean {
  return (
    text === 'confirm:change' ||
    /^(cambiar|modificar|editar|otra fecha)$/i.test(text.trim())
  );
}

function isExit(text: string): boolean {
  return /^(salir|atras|atrás|abortar|stop|menu|menú)$/i.test(text.trim());
}

function isReservationIntent(text: string): boolean {
  return /\b(reservar|reserva|mesa|hacer una reserva|nueva reserva)\b/i.test(
    text,
  );
}

function isCancelIntent(text: string): boolean {
  const t = text.trim().toLowerCase();
  return t === 'cancelar' || t === 'anular' || t.startsWith('cancelar ');
}

// ─────────────────────────────────────────────────────────────────────────────
// Mensajes interactivos (UI)
// ─────────────────────────────────────────────────────────────────────────────

async function sendWelcomeMenu(
  restaurant: RestaurantContext,
  fromPhone: string,
): Promise<void> {
  await sendWhatsAppInteractiveButtons({
    to: fromPhone,
    body: `¡Hola! Bienvenido a *${restaurant.name}*. ¿Qué quieres hacer?`,
    buttons: [
      { id: 'menu:reservar', title: '🍽️ Reservar' },
      { id: 'menu:cancelar', title: '❌ Cancelar' },
      { id: 'menu:contactar', title: '📞 Contactar' },
    ],
  });
}

async function sendContactInfo(
  restaurant: RestaurantContext,
  fromPhone: string,
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from('restaurants')
    .select('phone, address, city')
    .eq('id', restaurant.id)
    .single();

  const r = data as { phone?: string; address?: string; city?: string } | null;
  const lines = [
    `*${restaurant.name}*`,
    r?.phone ? `📞 ${r.phone}` : null,
    r?.address ? `📍 ${r.address}${r.city ? `, ${r.city}` : ''}` : null,
    ``,
    `Escribe *hola* para volver al menú principal.`,
  ].filter(Boolean) as string[];

  await sendWhatsAppTextMessage({ to: fromPhone, text: lines.join('\n') });
}

function buildDateSections(): ListSection[] {
  const today = todayISO();
  const thisWeek: ListSection = { title: 'Próximos días', rows: [] };
  const nextWeek: ListSection = { title: 'Próxima semana', rows: [] };

  for (let i = 0; i < 14; i++) {
    const date = addDaysISO(today, i);
    const title =
      i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : formatDateMedium(date);
    const description =
      i < 2
        ? `${formatDateMedium(date)} de ${formatMonth(date)}`
        : formatMonth(date);

    const row = { id: `date:${date}`, title, description };
    if (i < 7) thisWeek.rows.push(row);
    else nextWeek.rows.push(row);
  }

  return [thisWeek, nextWeek];
}

async function sendDatePicker(
  restaurant: RestaurantContext,
  fromPhone: string,
): Promise<void> {
  await sendWhatsAppInteractiveList({
    to: fromPhone,
    body: `Vamos a crear tu reserva en *${restaurant.name}*.\n\n¿Para qué día?`,
    button: '📅 Elegir fecha',
    sections: buildDateSections(),
  });
}

async function sendTimePicker(
  restaurant: RestaurantContext,
  fromPhone: string,
  dateISO: string,
  people: number | undefined,
): Promise<boolean> {
  const slots = await getAvailableSlots(restaurant.id, dateISO);
  const usable = slots.filter(
    (s) => s.available && (people ? s.remainingPeople >= people : true),
  );

  if (usable.length === 0) {
    await sendWhatsAppTextMessage({
      to: fromPhone,
      text: `No hay disponibilidad para ${formatDateLong(dateISO)}${people ? ` con ${people} personas` : ''}.\n\nEscribe *salir* y prueba otra fecha.`,
    });
    return false;
  }

  const lunch = usable.filter((s) => parseInt(s.time.slice(0, 2), 10) < 17);
  const dinner = usable.filter((s) => parseInt(s.time.slice(0, 2), 10) >= 17);

  const sections: ListSection[] = [];
  if (lunch.length > 0) {
    sections.push({
      title: '🍽️ Comida',
      rows: lunch.slice(0, 10).map((s) => ({
        id: `time:${s.time}`,
        title: formatTime(s.time),
        description: `${s.remainingPeople} sitios libres`,
      })),
    });
  }
  if (dinner.length > 0) {
    sections.push({
      title: '🌙 Cena',
      rows: dinner.slice(0, 10).map((s) => ({
        id: `time:${s.time}`,
        title: formatTime(s.time),
        description: `${s.remainingPeople} sitios libres`,
      })),
    });
  }

  await sendWhatsAppInteractiveList({
    to: fromPhone,
    body: `*${formatDateLong(dateISO)}*\n\n¿A qué hora?`,
    button: '🕘 Elegir hora',
    sections,
  });
  return true;
}

async function sendPeoplePicker(
  fromPhone: string,
  timeISO: string,
): Promise<void> {
  const sections: ListSection[] = [
    {
      title: 'Pequeño grupo',
      rows: [
        { id: 'people:1', title: '1 persona' },
        { id: 'people:2', title: '2 personas' },
        { id: 'people:3', title: '3 personas' },
        { id: 'people:4', title: '4 personas' },
      ],
    },
    {
      title: 'Grupo grande',
      rows: [
        { id: 'people:5', title: '5 personas' },
        { id: 'people:6', title: '6 personas' },
        { id: 'people:7', title: '7 personas' },
        { id: 'people:8', title: '8 personas' },
        { id: 'people:9', title: '9 personas' },
        { id: 'people:10', title: '10 personas' },
      ],
    },
  ];

  await sendWhatsAppInteractiveList({
    to: fromPhone,
    body: `*${formatTime(timeISO)}*\n\n¿Cuántas personas seréis?`,
    button: '👥 Elegir personas',
    sections,
  });
}

async function sendNamePrompt(
  fromPhone: string,
  people: number,
): Promise<void> {
  await sendWhatsAppTextMessage({
    to: fromPhone,
    text: `Anotado, ${people} ${people === 1 ? 'persona' : 'personas'}. ✅\n\n¿A qué nombre hacemos la reserva?`,
  });
}

async function sendConfirmation(
  fromPhone: string,
  draft: ConversationDraft,
): Promise<void> {
  const body = [
    `📋 *Resumen de tu reserva*`,
    ``,
    `📅 ${draft.reservation_date ? formatDateLong(draft.reservation_date) : '—'}`,
    `🕘 ${draft.reservation_time ? formatTime(draft.reservation_time) : '—'}`,
    `👥 ${draft.people} ${draft.people === 1 ? 'persona' : 'personas'}`,
    `👤 ${draft.customer_name}`,
    ``,
    `¿Confirmamos?`,
  ].join('\n');

  await sendWhatsAppInteractiveButtons({
    to: fromPhone,
    body,
    buttons: [
      { id: 'confirm:yes', title: '✅ Confirmar' },
      { id: 'confirm:change', title: '✏️ Cambiar' },
      { id: 'confirm:no', title: '❌ Cancelar' },
    ],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Máquina de estados
// ─────────────────────────────────────────────────────────────────────────────

export async function processConversation(args: {
  restaurant: RestaurantContext;
  fromPhone: string;
  text: string;
}): Promise<ProcessResult> {
  const { restaurant, fromPhone, text } = args;
  const trimmed = text.trim();

  // Atajos universales
  if (isExit(trimmed)) {
    await clearConversation(restaurant.id, fromPhone);
    await sendWelcomeMenu(restaurant, fromPhone);
    return { type: 'handled' };
  }

  if (trimmed === 'menu:reservar') {
    await upsertConversation(restaurant.id, fromPhone, 'awaiting_date', {});
    await sendDatePicker(restaurant, fromPhone);
    return { type: 'handled' };
  }
  if (trimmed === 'menu:cancelar') {
    return { type: 'cancel_reservation' };
  }
  if (trimmed === 'menu:contactar') {
    await sendContactInfo(restaurant, fromPhone);
    return { type: 'handled' };
  }

  const conv = await fetchActiveConversation(restaurant.id, fromPhone);

  if (!conv) {
    if (isCancelIntent(trimmed)) {
      return { type: 'cancel_reservation' };
    }
    if (isReservationIntent(trimmed)) {
      await upsertConversation(restaurant.id, fromPhone, 'awaiting_date', {});
      await sendDatePicker(restaurant, fromPhone);
      return { type: 'handled' };
    }
    await sendWelcomeMenu(restaurant, fromPhone);
    return { type: 'handled' };
  }

  switch (conv.state) {
    case 'awaiting_date': {
      const date = parseDateInput(trimmed);
      if (!date) {
        await sendWhatsAppTextMessage({
          to: fromPhone,
          text: 'No entendí la fecha. Pulsa el botón de abajo o escribe *mañana*, *viernes* o *15/06*.',
        });
        await sendDatePicker(restaurant, fromPhone);
        return { type: 'handled' };
      }
      await upsertConversation(restaurant.id, fromPhone, 'awaiting_time', {
        ...conv.draft,
        reservation_date: date,
      });
      const ok = await sendTimePicker(
        restaurant,
        fromPhone,
        date,
        conv.draft.people,
      );
      if (!ok) {
        await upsertConversation(
          restaurant.id,
          fromPhone,
          'awaiting_date',
          conv.draft,
        );
      }
      return { type: 'handled' };
    }

    case 'awaiting_time': {
      const time = parseTimeInput(trimmed);
      if (!time) {
        await sendWhatsAppTextMessage({
          to: fromPhone,
          text: 'No entendí la hora. Pulsa el botón de abajo o escribe *21:00*.',
        });
        if (conv.draft.reservation_date) {
          await sendTimePicker(
            restaurant,
            fromPhone,
            conv.draft.reservation_date,
            conv.draft.people,
          );
        }
        return { type: 'handled' };
      }
      await upsertConversation(restaurant.id, fromPhone, 'awaiting_people', {
        ...conv.draft,
        reservation_time: time,
      });
      await sendPeoplePicker(fromPhone, time);
      return { type: 'handled' };
    }

    case 'awaiting_people': {
      const people = parsePeopleInput(trimmed);
      if (!people) {
        await sendWhatsAppTextMessage({
          to: fromPhone,
          text: 'Selecciona el número de personas o escribe un número entre 1 y 20.',
        });
        if (conv.draft.reservation_time) {
          await sendPeoplePicker(fromPhone, conv.draft.reservation_time);
        }
        return { type: 'handled' };
      }
      await upsertConversation(restaurant.id, fromPhone, 'awaiting_name', {
        ...conv.draft,
        people,
      });
      await sendNamePrompt(fromPhone, people);
      return { type: 'handled' };
    }

    case 'awaiting_name': {
      if (trimmed.length < 2) {
        await sendWhatsAppTextMessage({
          to: fromPhone,
          text: 'Por favor, dime tu nombre.',
        });
        return { type: 'handled' };
      }
      const draft: ConversationDraft = {
        ...conv.draft,
        customer_name: trimmed.slice(0, 80),
      };
      await upsertConversation(
        restaurant.id,
        fromPhone,
        'awaiting_confirmation',
        draft,
      );
      await sendConfirmation(fromPhone, draft);
      return { type: 'handled' };
    }

    case 'awaiting_confirmation': {
      if (isConfirmChange(trimmed)) {
        await upsertConversation(restaurant.id, fromPhone, 'awaiting_date', {
          customer_name: conv.draft.customer_name,
        });
        await sendWhatsAppTextMessage({
          to: fromPhone,
          text: 'Vamos a cambiar la reserva. ¿Para qué día?',
        });
        await sendDatePicker(restaurant, fromPhone);
        return { type: 'handled' };
      }
      if (isConfirmNo(trimmed)) {
        await clearConversation(restaurant.id, fromPhone);
        await sendWhatsAppTextMessage({
          to: fromPhone,
          text: 'Hemos cancelado el proceso. Escribe *hola* cuando quieras empezar de nuevo.',
        });
        return { type: 'handled' };
      }
      if (isConfirmYes(trimmed)) {
        await finalizeReservation(restaurant, fromPhone, conv.draft);
        return { type: 'handled' };
      }
      await sendWhatsAppTextMessage({
        to: fromPhone,
        text: 'Pulsa uno de los botones para continuar.',
      });
      await sendConfirmation(fromPhone, conv.draft);
      return { type: 'handled' };
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Cierre del flujo: crea la reserva
// ─────────────────────────────────────────────────────────────────────────────

async function finalizeReservation(
  restaurant: RestaurantContext,
  fromPhone: string,
  draft: ConversationDraft,
): Promise<void> {
  if (
    !draft.reservation_date ||
    !draft.reservation_time ||
    !draft.people ||
    !draft.customer_name
  ) {
    await clearConversation(restaurant.id, fromPhone);
    await sendWhatsAppTextMessage({
      to: fromPhone,
      text: 'Faltan datos en tu reserva. Escribe *hola* para empezar de nuevo.',
    });
    return;
  }

  try {
    await assertSlotCapacity(
      restaurant.id,
      draft.reservation_date,
      draft.reservation_time,
      draft.people,
    );
  } catch (err) {
    await upsertConversation(restaurant.id, fromPhone, 'awaiting_time', {
      ...draft,
      reservation_time: undefined,
    });
    const reason =
      err instanceof Error ? err.message : 'No hay disponibilidad.';
    await sendWhatsAppTextMessage({
      to: fromPhone,
      text: `${reason}\n\nProbemos con otra hora:`,
    });
    await sendTimePicker(
      restaurant,
      fromPhone,
      draft.reservation_date,
      draft.people,
    );
    return;
  }

  const autoConfirm = draft.people <= 6;
  const status = autoConfirm ? 'confirmed' : 'pending';

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('reservations')
    .insert({
      restaurant_id: restaurant.id,
      customer_name: draft.customer_name,
      customer_phone: fromPhone,
      reservation_date: draft.reservation_date,
      reservation_time: draft.reservation_time,
      people: draft.people,
      status,
      confirmation_mode: autoConfirm ? 'auto' : 'manual',
    })
    .select('*')
    .single();

  if (error || !data) {
    console.error('[whatsapp:conversation:insert]', error);
    await clearConversation(restaurant.id, fromPhone);
    await sendWhatsAppTextMessage({
      to: fromPhone,
      text: 'No hemos podido crear la reserva. Contacta con el restaurante.',
    });
    return;
  }

  await clearConversation(restaurant.id, fromPhone);
  await sendReservationNotifications({
    reservation: data as Reservation,
    event: 'created',
  });

  const headline = autoConfirm
    ? `✅ *Reserva confirmada*`
    : `📝 *Reserva recibida*`;

  await sendWhatsAppTextMessage({
    to: fromPhone,
    text: [
      headline,
      ``,
      `📅 ${formatDateLong(draft.reservation_date)}`,
      `🕘 ${formatTime(draft.reservation_time)}`,
      `👥 ${draft.people} ${draft.people === 1 ? 'persona' : 'personas'}`,
      `👤 ${draft.customer_name}`,
      ``,
      autoConfirm
        ? `¡Te esperamos! 🎉`
        : `El restaurante la revisará y te confirmará en breve.`,
    ].join('\n'),
  });
}
