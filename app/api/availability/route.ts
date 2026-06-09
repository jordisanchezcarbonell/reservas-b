import { NextResponse } from 'next/server';
import { getAvailableSlots } from '@/lib/availability';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const restaurantId = url.searchParams.get('restaurantId');
  const date = url.searchParams.get('date');

  if (!restaurantId || !date) {
    return NextResponse.json(
      { error: 'restaurantId y date son obligatorios' },
      { status: 400 },
    );
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Fecha no válida' }, { status: 400 });
  }

  try {
    const slots = await getAvailableSlots(restaurantId, date);
    return NextResponse.json({ slots }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[availability:route]', err);
    return NextResponse.json(
      { error: 'No se pudo cargar la disponibilidad' },
      { status: 500 },
    );
  }
}
