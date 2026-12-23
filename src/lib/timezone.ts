export const RESTAURANT_TIMEZONE = 'Asia/Dubai';
export const RESTAURANT_UTC_OFFSET = '+04:00';

export interface NormalizedSlot {
  date: string;      // YYYY-MM-DD in Asia/Dubai
  time: string;      // HH:MM (24-hour) in Asia/Dubai
  isoSlot: string;   // YYYY-MM-DDTHH:MM+04:00
}

/**
 * Normalizes restaurant booking date and time strings into canonical Asia/Dubai (+04:00)
 * 24-hour format so "7:00 PM", "19:00", and "19:00:00" map to the exact same capacity slot.
 */
export function normalizeRestaurantSlot(rawDate: string, rawTime: string): NormalizedSlot | null {
  const d = (rawDate || '').trim();
  const t = (rawTime || '').trim();

  // Validate YYYY-MM-DD
  const dateMatch = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  // Support 12-hour ("7:00 PM", "12:30am") and 24-hour ("19:00", "09:30:00")
  let hours: number;
  let minutes: number;
  const m12 = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const m24 = t.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m12) {
    hours = Number(m12[1]);
    minutes = Number(m12[2]);
    const meridiem = m12[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (meridiem === 'PM' && hours !== 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  } else if (m24) {
    hours = Number(m24[1]);
    minutes = Number(m24[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  } else {
    return null;
  }

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return {
    date: `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`,
    time: `${hh}:${mm}`,
    isoSlot: `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T${hh}:${mm}${RESTAURANT_UTC_OFFSET}`,
  };
}
