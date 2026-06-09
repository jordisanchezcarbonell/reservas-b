import { formatDateLong, formatTime } from '../format';
import {
  WHATSAPP_TEMPLATES,
  type ReservationVars,
  type WhatsAppTemplateName,
} from './types';

export { WHATSAPP_TEMPLATES };

type TemplateComponent = {
  type: 'body' | 'header' | 'button';
  sub_type?: string;
  index?: string;
  parameters: Array<{ type: 'text'; text: string }>;
};

export type TemplateRender = {
  components: TemplateComponent[];
  fallbackText: string;
};

function formatVars(vars: ReservationVars) {
  return {
    customerName: vars.customerName,
    restaurantName: vars.restaurantName,
    fecha: formatDateLong(vars.reservationDate),
    hora: formatTime(vars.reservationTime),
    personas: vars.people === 1 ? '1 persona' : `${vars.people} personas`,
    people: String(vars.people),
    reservationManageUrl: vars.reservationManageUrl ?? '',
    restaurantPhone: vars.restaurantPhone ?? '',
  };
}

function body(parameters: string[]): TemplateComponent {
  return {
    type: 'body',
    parameters: parameters.map((text) => ({
      type: 'text' as const,
      text: text && text.trim().length > 0 ? text : '-',
    })),
  };
}

export function renderTemplate(
  templateName: WhatsAppTemplateName,
  vars: ReservationVars,
): TemplateRender {
  const v = formatVars(vars);

  switch (templateName) {
    case WHATSAPP_TEMPLATES.reservationCreatedRestaurant:
      return {
        components: [
          body([
            v.restaurantName,
            v.fecha,
            v.hora,
            v.people,
            v.customerName,
            v.reservationManageUrl,
          ]),
        ],
        fallbackText: [
          `Nueva reserva en ${v.restaurantName}`,
          ``,
          `Fecha: ${v.fecha}`,
          `Hora: ${v.hora}`,
          `Personas: ${v.personas}`,
          `Cliente: ${v.customerName}`,
          v.reservationManageUrl
            ? `\nGestionar reserva:\n${v.reservationManageUrl}`
            : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };

    case WHATSAPP_TEMPLATES.reservationConfirmedCustomer:
      return {
        components: [
          body([
            v.customerName,
            v.restaurantName,
            v.fecha,
            v.hora,
            v.people,
          ]),
        ],
        fallbackText: [
          `Hola ${v.customerName},`,
          ``,
          `Tu reserva en ${v.restaurantName} está confirmada.`,
          ``,
          `Fecha: ${v.fecha}`,
          `Hora: ${v.hora}`,
          `Personas: ${v.personas}`,
          ``,
          `¡Te esperamos!`,
        ].join('\n'),
      };

    case WHATSAPP_TEMPLATES.reservationCancelledCustomer:
      return {
        components: [
          body([
            v.customerName,
            v.restaurantName,
            v.fecha,
            v.hora,
          ]),
        ],
        fallbackText: [
          `Hola ${v.customerName},`,
          ``,
          `Lo sentimos, tu reserva en ${v.restaurantName} para el día ${v.fecha} a las ${v.hora} no ha podido ser confirmada.`,
          ``,
          `Puedes contactar con el restaurante o probar otra fecha.`,
        ].join('\n'),
      };

    case WHATSAPP_TEMPLATES.reservationReminderCustomer:
      return {
        components: [
          body([
            v.customerName,
            v.restaurantName,
            v.fecha,
            v.hora,
            v.people,
          ]),
        ],
        fallbackText: [
          `Hola ${v.customerName},`,
          ``,
          `Te recordamos tu reserva en ${v.restaurantName}:`,
          ``,
          `Fecha: ${v.fecha}`,
          `Hora: ${v.hora}`,
          `Personas: ${v.personas}`,
          ``,
          `Si no puedes venir, contacta con el restaurante.`,
        ].join('\n'),
      };
  }
}
