import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { handleIncomingMessage } from '@/lib/whatsapp/handlers';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && verifyToken && token === verifyToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse('Forbidden', { status: 403 });
}

type InteractiveReply = { id?: string; title?: string };

type MessagePayload = {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  interactive?: {
    type?: 'button_reply' | 'list_reply';
    button_reply?: InteractiveReply;
    list_reply?: InteractiveReply;
  };
  timestamp?: string;
};

function extractIncomingText(message: MessagePayload): string | null {
  if (message.type === 'text') return message.text?.body ?? null;
  if (message.type === 'interactive') {
    const i = message.interactive;
    if (i?.type === 'button_reply') return i.button_reply?.id ?? null;
    if (i?.type === 'list_reply') return i.list_reply?.id ?? null;
  }
  return null;
}

type StatusPayload = {
  id?: string;
  recipient_id?: string;
  status?: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp?: string;
};

type ChangeValue = {
  messages?: MessagePayload[];
  statuses?: StatusPayload[];
  metadata?: {
    display_phone_number?: string;
    phone_number_id?: string;
  };
};

type WebhookBody = {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      value?: ChangeValue;
      field?: string;
    }>;
  }>;
};

function buildEventId(prefix: string, id: string | undefined): string | null {
  if (!id) return null;
  return `${prefix}:${id}`;
}

async function persistEvent(args: {
  eventId: string;
  fromPhone: string | null;
  messageType: string | null;
  messageText: string | null;
  payload: unknown;
}): Promise<{ inserted: boolean }> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from('whatsapp_events').insert({
    event_id: args.eventId,
    from_phone: args.fromPhone,
    message_type: args.messageType,
    message_text: args.messageText,
    payload: args.payload,
    processed: false,
  });

  if (error) {
    if ((error as { code?: string }).code === '23505') {
      return { inserted: false };
    }
    console.error('[whatsapp:webhook:insert]', error);
    return { inserted: false };
  }
  return { inserted: true };
}

async function markEventProcessed(eventId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin
    .from('whatsapp_events')
    .update({ processed: true })
    .eq('event_id', eventId);
}

async function updateMessageStatus(status: StatusPayload): Promise<void> {
  if (!status.id || !status.status) return;
  const admin = createSupabaseAdminClient();
  await admin
    .from('message_logs')
    .update({ status: status.status })
    .eq('provider_message_id', status.id);
}

export async function POST(request: NextRequest) {
  let body: WebhookBody;
  try {
    body = (await request.json()) as WebhookBody;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const changes = body.entry?.flatMap((e) => e.changes ?? []) ?? [];

  for (const change of changes) {
    const value = change.value;
    if (!value) continue;

    for (const status of value.statuses ?? []) {
      const eventId = buildEventId('status', status.id);
      if (!eventId) continue;
      const { inserted } = await persistEvent({
        eventId,
        fromPhone: status.recipient_id ?? null,
        messageType: 'status',
        messageText: status.status ?? null,
        payload: status,
      });
      if (inserted) {
        await updateMessageStatus(status);
        await markEventProcessed(eventId);
      }
    }

    const toDisplayPhone = value.metadata?.display_phone_number ?? null;

    for (const message of value.messages ?? []) {
      const eventId = buildEventId('message', message.id);
      if (!eventId) continue;
      const text = extractIncomingText(message);
      const { inserted } = await persistEvent({
        eventId,
        fromPhone: message.from ?? null,
        messageType: message.type ?? null,
        messageText: text,
        payload: message,
      });
      if (!inserted) continue;

      try {
        if (message.from && message.type) {
          await handleIncomingMessage({
            eventId,
            fromPhone: message.from,
            type: message.type,
            text,
            toDisplayPhone,
          });
        }
      } catch (err) {
        console.error('[whatsapp:webhook:handler]', err);
      } finally {
        await markEventProcessed(eventId);
      }
    }
  }

  return NextResponse.json({ ok: true });
}
