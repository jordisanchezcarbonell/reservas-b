export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'cancelled'
  | 'completed'
  | 'no_show';

export type ConfirmationMode = 'auto' | 'manual';

export type Restaurant = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  whatsapp_phone: string | null;
  address: string | null;
  city: string | null;
  google_maps_url: string | null;
  hero_image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ReservationSlot = {
  id: string;
  restaurant_id: string;
  day_of_week: number;
  time: string;
  max_reservations: number;
  max_people: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Reservation = {
  id: string;
  restaurant_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  reservation_date: string;
  reservation_time: string;
  people: number;
  notes: string | null;
  status: ReservationStatus;
  confirmation_mode: ConfirmationMode;
  created_at: string;
  updated_at: string;
};

export type RestaurantUser = {
  id: string;
  restaurant_id: string;
  user_id: string;
  role: string;
  created_at: string;
};

export type AvailableSlot = {
  time: string;
  remainingReservations: number;
  remainingPeople: number;
  available: boolean;
};

export type MessageChannel = 'email' | 'whatsapp';

export type MessageStatus =
  | 'pending'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'read';

export type MessageLog = {
  id: string;
  restaurant_id: string | null;
  reservation_id: string | null;
  channel: MessageChannel;
  recipient: string;
  template_name: string | null;
  status: MessageStatus;
  provider_message_id: string | null;
  provider_response: unknown;
  error_message: string | null;
  created_at: string;
};

export type WhatsappEvent = {
  id: string;
  event_id: string | null;
  from_phone: string | null;
  message_type: string | null;
  message_text: string | null;
  payload: unknown;
  processed: boolean;
  created_at: string;
};
