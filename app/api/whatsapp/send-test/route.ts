import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { sendWhatsAppTextMessage } from '@/lib/whatsapp/client';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  to: z.string().min(6),
  message: z.string().min(1).max(1000),
});

async function isAuthorized(request: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET;

  const authHeader = request.headers.get('authorization');
  console.log('Authorization header:', authHeader);
  console.log('Expected cron secret:', cronSecret);
  console.log(
    'Is cron secret match:',
    cronSecret && authHeader === `Bearer ${cronSecret}`,
  );
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;

  const supabase = createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return Boolean(data.user);
}

export async function POST(request: NextRequest) {
  console.log('Received request to send WhatsApp message');
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  console.log('Request is authorized');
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

  const result = await sendWhatsAppTextMessage({
    to: parsed.data.to,
    text: parsed.data.message,
  });

  return NextResponse.json(result, { status: result.success ? 200 : 502 });
}
