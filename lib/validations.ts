import { z } from 'zod';

export const reservationInputSchema = z.object({
  restaurantId: z.string().uuid('Restaurante no válido'),
  customerName: z
    .string()
    .trim()
    .min(2, 'El nombre es demasiado corto')
    .max(80, 'El nombre es demasiado largo'),
  customerPhone: z
    .string()
    .trim()
    .min(6, 'El teléfono no es válido')
    .max(20, 'El teléfono no es válido'),
  customerEmail: z
    .string()
    .trim()
    .email('El email no es válido')
    .optional()
    .or(z.literal('')),
  reservationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida'),
  reservationTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Hora no válida'),
  people: z.coerce
    .number({ invalid_type_error: 'Indica el número de personas' })
    .int()
    .min(1, 'Mínimo 1 persona')
    .max(20, 'Para grupos grandes, contacta por teléfono'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export type ReservationInput = z.infer<typeof reservationInputSchema>;
