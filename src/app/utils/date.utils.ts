/**
 * Calendar-day helpers.
 *
 * Every date in the app represents a *calendar day* in the user's local
 * timezone. Never use `Date#toISOString()` to format a day: for Italy
 * (UTC+1/+2) the UTC representation of local midnight is the *previous* day,
 * which used to shift dates by one day in charts, filters and labels.
 */

/** Format a Date as YYYY-MM-DD using LOCAL time. */
export function toLocalISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parse an ISO `YYYY-MM-DD` string as LOCAL midnight.
 * `new Date('2026-06-01')` would be parsed as UTC and therefore land on
 * 2026-05-31 22:00 in Italy, breaking every date-range comparison.
 */
export function parseLocalDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return isNaN(d.getTime()) ? null : d;
}

/** Start of the day (00:00:00.000) in local time */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** End of the day (23:59:59.999) in local time */
export function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

/** Inclusive number of days between two calendar days */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

/** Days in a given month (month is 0-based) */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** YYYY-MM bucket key */
export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** YYYY-MM → short label, e.g. "giu 2026" */
export function monthLabel(key: string, lang: string): string {
  const [year, month] = key.split('-').map(Number);
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  return new Date(year, month - 1, 1).toLocaleDateString(locale, {
    month: 'short',
    year: 'numeric',
  });
}

/** YYYY-MM-DD → short label, e.g. "23 giu" */
export function dayLabel(key: string, lang: string): string {
  const d = parseLocalDate(key);
  if (!d) return key;
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short' });
}

/** Full human label, e.g. "23 giugno 2026" */
export function fullDateLabel(d: Date, lang: string): string {
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Short human label, e.g. "23 giu 2026" */
export function shortDateLabel(d: Date, lang: string): string {
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Compact range label, e.g. "01 ago 2025 – 31 ago 2026" */
export function rangeLabel(from: Date | null, to: Date | null, lang: string): string {
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  const fmt = (d: Date) =>
    d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
  if (from && to) return `${fmt(from)} – ${fmt(to)}`;
  if (from) return `${fmt(from)} →`;
  if (to) return `→ ${fmt(to)}`;
  return '';
}
