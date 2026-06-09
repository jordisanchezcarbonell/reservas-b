import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { handleIncomingMessage } from '@/lib/whatsapp/handlers';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  from: z.string().min(6),
  text: z.string().min(1).max(1000),
  to: z.string().optional(),
});

/**
 * Endpoint de desarrollo. Simula un mensaje entrante de WhatsApp sin pasar
 * por Meta. Solo disponible cuando NODE_ENV !== 'production'.
 *
 * curl -X POST http://localhost:3000/api/whatsapp/simulate \
 *   -H "Content-Type: application/json" \
 *   -d '{"from":"34600000000","text":"reservar"}'
 */
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'invalid_body' },
      { status: 400 },
    );
  }

  await handleIncomingMessage({
    eventId: `sim:${Date.now()}`,
    fromPhone: parsed.data.from,
    type: 'text',
    text: parsed.data.text,
    toDisplayPhone: parsed.data.to ?? null,
  });

  return NextResponse.json({ ok: true });
}
