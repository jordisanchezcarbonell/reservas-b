import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

export function formatDateLong(dateISO: string): string {
  return format(parseISO(dateISO), "EEEE d 'de' MMMM", { locale: es });
}

export function formatDateShort(dateISO: string): string {
  return format(parseISO(dateISO), "d MMM yyyy", { locale: es });
}

export function formatDateMedium(dateISO: string): string {
  const raw = format(parseISO(dateISO), "EEEE d", { locale: es });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatMonth(dateISO: string): string {
  return format(parseISO(dateISO), "MMMM", { locale: es });
}

export function formatTime(timeISO: string): string {
  // Convierte "13:00:00" o "13:00" a "13:00"
  return timeISO.slice(0, 5);
}

export function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(dateISO: string, days: number): string {
  const d = parseISO(dateISO);
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dayOfWeekFromISO(dateISO: string): number {
  // 0 = domingo, 1 = lunes, ..., 6 = sábado
  return parseISO(dateISO).getDay();
}
