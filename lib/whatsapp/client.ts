import 'server-only';
import { renderTemplate, WHATSAPP_TEMPLATES } from './templates';
import type {
  ReservationToParams,
  SendInteractiveButtonsParams,
  SendInteractiveListParams,
  SendTemplateParams,
  SendTextParams,
  WhatsAppResult,
} from './types';

const DEFAULT_API_VERSION = 'v23.0';
const DEFAULT_LANGUAGE = 'es';

type Credentials = {
  accessToken: string;
  phoneNumberId: string;
  apiVersion: string;
};

function readCredentials(): Credentials | null {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!accessToken || !phoneNumberId) return null;
  return {
    accessToken,
    phoneNumberId,
    apiVersion: process.env.WHATSAPP_API_VERSION || DEFAULT_API_VERSION,
  };
}

export function normalizePhoneE164(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return null;
  if (digits.length === 9) return `34${digits}`;
  return digits;
}

async function callMetaApi(
  creds: Credentials,
  payload: Record<string, unknown>,
): Promise<WhatsAppResult> {
  const url = `https://graph.facebook.com/${creds.apiVersion}/${creds.phoneNumberId}/messages`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data: unknown = await res.json().catch(() => ({}));

    if (!res.ok) {
      const error =
        (data as { error?: { message?: string } })?.error?.message ??
        `HTTP ${res.status}`;
      return { success: false, provider: 'whatsapp', error, raw: data };
    }

    const messageId = (data as { messages?: Array<{ id?: string }> })
      ?.messages?.[0]?.id;
    return { success: true, provider: 'whatsapp', messageId, raw: data };
  } catch (err) {
    return {
      success: false,
      provider: 'whatsapp',
      error: err instanceof Error ? err.message : 'fetch_error',
    };
  }
}

function mockResult(label: string, payload: unknown): WhatsAppResult {
  console.log('[whatsapp:mock]', label, JSON.stringify(payload, null, 2));
  return {
    success: true,
    provider: 'whatsapp',
    messageId: `mock_${Date.now()}`,
    raw: { mock: true, payload },
  };
}

export async function sendWhatsAppTemplateMessage(
  params: SendTemplateParams,
): Promise<WhatsAppResult> {
  const to = normalizePhoneE164(params.to);
  if (!to) {
    return {
      success: false,
      provider: 'whatsapp',
      error: 'invalid_phone',
    };
  }

  const rendered = renderTemplate(params.templateName, params.vars);
  const language = params.languageCode || DEFAULT_LANGUAGE;

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: params.templateName,
      language: { code: language },
      components: rendered.components,
    },
  };

  const creds = readCredentials();
  if (!creds) {
    return mockResult(`template:${params.templateName}`, {
      ...payload,
      _fallbackText: rendered.fallbackText,
    });
  }

  return callMetaApi(creds, payload);
}

export async function sendWhatsAppTextMessage(
  params: SendTextParams,
): Promise<WhatsAppResult> {
  const to = normalizePhoneE164(params.to);
  if (!to) {
    return {
      success: false,
      provider: 'whatsapp',
      error: 'invalid_phone',
    };
  }

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body: params.text, preview_url: false },
  };

  const creds = readCredentials();
  if (!creds) {
    return mockResult('text', payload);
  }

  return callMetaApi(creds, payload);
}

export async function sendWhatsAppInteractiveButtons(
  params: SendInteractiveButtonsParams,
): Promise<WhatsAppResult> {
  const to = normalizePhoneE164(params.to);
  if (!to) {
    return { success: false, provider: 'whatsapp', error: 'invalid_phone' };
  }

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      ...(params.header
        ? { header: { type: 'text', text: params.header.slice(0, 60) } }
        : {}),
      body: { text: params.body.slice(0, 1024) },
      ...(params.footer
        ? { footer: { text: params.footer.slice(0, 60) } }
        : {}),
      action: {
        buttons: params.buttons.slice(0, 3).map((b) => ({
          type: 'reply',
          reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) },
        })),
      },
    },
  };

  const creds = readCredentials();
  if (!creds) return mockResult('interactive:buttons', payload);
  return callMetaApi(creds, payload);
}

export async function sendWhatsAppInteractiveList(
  params: SendInteractiveListParams,
): Promise<WhatsAppResult> {
  const to = normalizePhoneE164(params.to);
  if (!to) {
    return { success: false, provider: 'whatsapp', error: 'invalid_phone' };
  }

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      ...(params.header
        ? { header: { type: 'text', text: params.header.slice(0, 60) } }
        : {}),
      body: { text: params.body.slice(0, 1024) },
      ...(params.footer
        ? { footer: { text: params.footer.slice(0, 60) } }
        : {}),
      action: {
        button: params.button.slice(0, 20),
        sections: params.sections.slice(0, 10).map((s) => ({
          ...(s.title ? { title: s.title.slice(0, 24) } : {}),
          rows: s.rows.slice(0, 10).map((r) => ({
            id: r.id.slice(0, 200),
            title: r.title.slice(0, 24),
            ...(r.description
              ? { description: r.description.slice(0, 72) }
              : {}),
          })),
        })),
      },
    },
  };

  const creds = readCredentials();
  if (!creds) return mockResult('interactive:list', payload);
  return callMetaApi(creds, payload);
}

export function sendReservationConfirmedWhatsApp(
  params: ReservationToParams,
): Promise<WhatsAppResult> {
  return sendWhatsAppTemplateMessage({
    to: params.to,
    templateName: WHATSAPP_TEMPLATES.reservationConfirmedCustomer,
    vars: params.vars,
  });
}

export function sendReservationCancelledWhatsApp(
  params: ReservationToParams,
): Promise<WhatsAppResult> {
  return sendWhatsAppTemplateMessage({
    to: params.to,
    templateName: WHATSAPP_TEMPLATES.reservationCancelledCustomer,
    vars: params.vars,
  });
}

export function sendNewReservationToRestaurantWhatsApp(
  params: ReservationToParams,
): Promise<WhatsAppResult> {
  return sendWhatsAppTemplateMessage({
    to: params.to,
    templateName: WHATSAPP_TEMPLATES.reservationCreatedRestaurant,
    vars: params.vars,
  });
}

export function sendReservationReminderWhatsApp(
  params: ReservationToParams,
): Promise<WhatsAppResult> {
  return sendWhatsAppTemplateMessage({
    to: params.to,
    templateName: WHATSAPP_TEMPLATES.reservationReminderCustomer,
    vars: params.vars,
  });
}
