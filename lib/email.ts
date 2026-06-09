import 'server-only';
import { formatDateLong, formatTime } from './format';

export type EmailType = 'request_received' | 'confirmed' | 'cancelled';

export type EmailPayload = {
  to: string | null | undefined;
  type: EmailType;
  vars: {
    customerName: string;
    restaurantName: string;
    reservationDate: string;
    reservationTime: string;
    people: number;
  };
};

type Template = { subject: string; html: string; text: string };

function buildTemplate(payload: EmailPayload): Template {
  const { vars, type } = payload;
  const fecha = formatDateLong(vars.reservationDate);
  const hora = formatTime(vars.reservationTime);
  const personas = vars.people === 1 ? '1 persona' : `${vars.people} personas`;

  const base = (title: string, body: string) => ({
    subject: title,
    text: `${title}\n\nHola ${vars.customerName},\n\n${body.replace(/<[^>]+>/g, '')}\n\n— ${vars.restaurantName}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width:560px; margin:0 auto; padding:32px 24px; color:#2A2A28; background:#FBF7F0;">
        <h1 style="font-size:20px; margin:0 0 16px;">${title}</h1>
        <p style="margin:0 0 16px;">Hola ${vars.customerName},</p>
        ${body}
        <hr style="border:none; border-top:1px solid #E5DDCB; margin:24px 0;" />
        <p style="margin:0; color:#5B5B57; font-size:14px;">${vars.restaurantName}</p>
      </div>
    `,
  });

  const detalles = `
    <div style="background:#fff; border:1px solid #E5DDCB; border-radius:12px; padding:16px; margin:16px 0;">
      <p style="margin:0 0 8px;"><strong>Restaurante:</strong> ${vars.restaurantName}</p>
      <p style="margin:0 0 8px;"><strong>Fecha:</strong> ${fecha}</p>
      <p style="margin:0 0 8px;"><strong>Hora:</strong> ${hora}</p>
      <p style="margin:0;"><strong>Personas:</strong> ${personas}</p>
    </div>
  `;

  switch (type) {
    case 'request_received':
      return base(
        'Hemos recibido tu solicitud de reserva',
        `<p style="margin:0 0 16px;">Estamos revisando la disponibilidad para tu grupo. Te confirmaremos por email en cuanto la validemos.</p>${detalles}`,
      );
    case 'confirmed':
      return base(
        'Tu reserva está confirmada',
        `<p style="margin:0 0 16px;">¡Te esperamos! Estos son los detalles de tu reserva:</p>${detalles}<p style="margin:0;">Si no puedes venir, escríbenos para liberar el cupo. Gracias.</p>`,
      );
    case 'cancelled':
      return base(
        'Tu reserva ha sido cancelada',
        `<p style="margin:0 0 16px;">Lamentamos las molestias. Si fue un error, contáctanos y te ayudamos a hacer una nueva reserva.</p>${detalles}`,
      );
  }
}

export async function sendReservationEmail(payload: EmailPayload): Promise<void> {
  if (!payload.to) return;

  const tpl = buildTemplate(payload);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || 'reservas@example.com';

  if (!apiKey) {
    console.log('[email:mock]', {
      to: payload.to,
      type: payload.type,
      subject: tpl.subject,
      vars: payload.vars,
    });
    return;
  }

  try {
    const { Resend } = await import('resend');
    const resend = new Resend(apiKey);
    await resend.emails.send({
      from,
      to: payload.to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });
  } catch (err) {
    console.error('[email:error]', err);
  }
}
