import { addDaysISO, todayISO } from '../format';

const WEEKDAYS_ES: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  miércoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sábado: 6,
};

const MONTHS_ES: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function nextWeekdayISO(weekday: number): string {
  const today = todayISO();
  const todayDow = new Date(today + 'T00:00:00').getDay();
  let diff = weekday - todayDow;
  if (diff <= 0) diff += 7;
  return addDaysISO(today, diff);
}

function isFutureOrToday(dateISO: string): boolean {
  return dateISO >= todayISO();
}

function bumpYearIfPast(year: number, month: number, day: number): string {
  let date = `${year}-${pad(month)}-${pad(day)}`;
  if (!isFutureOrToday(date)) {
    date = `${year + 1}-${pad(month)}-${pad(day)}`;
  }
  return date;
}

export function parseDateES(input: string): string | null {
  const text = input.trim().toLowerCase();

  if (text === 'hoy') return todayISO();
  if (text === 'mañana' || text === 'manana') return addDaysISO(todayISO(), 1);
  if (text.includes('pasado mañana') || text.includes('pasado manana')) {
    return addDaysISO(todayISO(), 2);
  }

  for (const [name, idx] of Object.entries(WEEKDAYS_ES)) {
    const re = new RegExp(`\\b${name}\\b`);
    if (re.test(text)) return nextWeekdayISO(idx);
  }

  const ddmm = text.match(/(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
  if (ddmm) {
    const day = parseInt(ddmm[1], 10);
    const month = parseInt(ddmm[2], 10);
    let year = ddmm[3] ? parseInt(ddmm[3], 10) : new Date().getFullYear();
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return bumpYearIfPast(year, month, day);
    }
  }

  const de = text.match(/(\d{1,2})\s+(?:de\s+)?([a-záéíóúñ]+)/i);
  if (de) {
    const day = parseInt(de[1], 10);
    const monthName = de[2].toLowerCase();
    const month = MONTHS_ES[monthName];
    if (month && day >= 1 && day <= 31) {
      return bumpYearIfPast(new Date().getFullYear(), month, day);
    }
  }

  return null;
}

export function parseTime(input: string): string | null {
  const text = input.trim().toLowerCase();

  const colon = text.match(/(\d{1,2})[:.](\d{2})/);
  if (colon) {
    const h = parseInt(colon[1], 10);
    const m = parseInt(colon[2], 10);
    if (h >= 0 && h < 24 && m >= 0 && m < 60) {
      return `${pad(h)}:${pad(m)}`;
    }
  }

  const hMark = text.match(/(\d{1,2})\s*h\s*(\d{2})?/);
  if (hMark) {
    const h = parseInt(hMark[1], 10);
    const m = hMark[2] ? parseInt(hMark[2], 10) : 0;
    if (h >= 0 && h < 24 && m >= 0 && m < 60) {
      return `${pad(h)}:${pad(m)}`;
    }
  }

  const only = text.match(/^(\d{1,2})$/);
  if (only) {
    const h = parseInt(only[1], 10);
    if (h >= 7 && h < 24) return `${pad(h)}:00`;
  }

  return null;
}

export function parsePeople(input: string): number | null {
  const match = input.match(/\d+/);
  if (!match) return null;
  const n = parseInt(match[0], 10);
  if (n >= 1 && n <= 20) return n;
  return null;
}

export function parseAffirmative(input: string): boolean {
  return /^(s[ií]|yes|ok|vale|confirmar|confirmo|claro)$/i.test(input.trim());
}

export function parseNegative(input: string): boolean {
  return /^(no|nope|cancelar|anular)$/i.test(input.trim());
}
