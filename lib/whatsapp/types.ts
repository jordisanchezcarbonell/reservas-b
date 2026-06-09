export type WhatsAppResult = {
  success: boolean;
  provider: 'whatsapp';
  messageId?: string;
  error?: string;
  raw?: unknown;
};

export type ReservationVars = {
  customerName: string;
  restaurantName: string;
  reservationDate: string;
  reservationTime: string;
  people: number;
  reservationManageUrl?: string;
  restaurantPhone?: string;
};

export type SendTemplateParams = {
  to: string;
  templateName: WhatsAppTemplateName;
  languageCode?: string;
  vars: ReservationVars;
};

export type SendTextParams = {
  to: string;
  text: string;
};

export type InteractiveButton = {
  id: string;
  title: string;
};

export type ListRow = {
  id: string;
  title: string;
  description?: string;
};

export type ListSection = {
  title?: string;
  rows: ListRow[];
};

export type SendInteractiveButtonsParams = {
  to: string;
  body: string;
  buttons: InteractiveButton[];
  header?: string;
  footer?: string;
};

export type SendInteractiveListParams = {
  to: string;
  body: string;
  button: string;
  sections: ListSection[];
  header?: string;
  footer?: string;
};

export type ReservationToParams = {
  to: string;
  vars: ReservationVars;
};

export const WHATSAPP_TEMPLATES = {
  reservationCreatedRestaurant: 'reservation_created_restaurant',
  reservationConfirmedCustomer: 'reservation_confirmed_customer',
  reservationCancelledCustomer: 'reservation_cancelled_customer',
  reservationReminderCustomer: 'reservation_reminder_customer',
} as const;

export type WhatsAppTemplateName =
  (typeof WHATSAPP_TEMPLATES)[keyof typeof WHATSAPP_TEMPLATES];
