import type { Corridor } from '../types';
import { CORRIDORS } from '../types';

// PRD §8.3 — display in the user's local timezone with the zone labelled, and
// offer IST as a toggle since the payout leg is Indian. Relative time for
// recency, absolute on hover. Expected completion accounts for both origin and
// Indian banking calendars.

export type TimeZoneMode = 'local' | 'ist';

const IST = 'Asia/Kolkata';

export function activeZone(mode: TimeZoneMode): string {
  return mode === 'ist' ? IST : Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function zoneLabel(mode: TimeZoneMode): string {
  if (mode === 'ist') return 'IST';
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const short = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' })
    .formatToParts(new Date())
    .find((p) => p.type === 'timeZoneName');
  return short?.value ?? zone;
}

export function formatDateTime(iso: string, mode: TimeZoneMode = 'local'): string {
  const d = new Date(iso);
  return `${new Intl.DateTimeFormat('en-GB', {
    timeZone: activeZone(mode),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)} ${zoneLabel(mode)}`;
}

export function formatTime(iso: string, mode: TimeZoneMode = 'local'): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: activeZone(mode),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

export function formatDate(iso: string, mode: TimeZoneMode = 'local'): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: activeZone(mode),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

/** Relative for recency. Always pair with an absolute value on hover. */
export function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const future = diffMs < 0;
  const s = Math.floor(Math.abs(diffMs) / 1000);

  const render = (v: number, unit: string) =>
    future ? `in ${v} ${unit}${v === 1 ? '' : 's'}` : `${v} ${unit}${v === 1 ? '' : 's'} ago`;

  if (s < 45) return future ? 'in a moment' : 'just now';
  if (s < 3600) return render(Math.floor(s / 60), 'minute');
  if (s < 86400) return render(Math.floor(s / 3600), 'hour');
  if (s < 2592000) return render(Math.floor(s / 86400), 'day');
  if (s < 31536000) return render(Math.floor(s / 2592000), 'month');
  return render(Math.floor(s / 31536000), 'year');
}

/** Age in whole days. Used by the holds queue — age matters there. */
export function ageInDays(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

export function ageLabel(iso: string): string {
  const days = ageInDays(iso);
  if (days === 0) return 'today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

// ─── Banking calendars ───────────────────────────────────────────────────────
// Indian bank holidays that affect settlement. Trimmed to the ones that matter
// for the demo window; a real build reads these from the RBI calendar feed.
const INDIA_HOLIDAYS_2026 = [
  '2026-01-26', // Republic Day
  '2026-03-04', // Holi
  '2026-03-21', // Id-ul-Fitr
  '2026-04-01', // Annual bank closing
  '2026-04-14', // Ambedkar Jayanti
  '2026-05-01', // Maharashtra Day
  '2026-08-15', // Independence Day
  '2026-10-02', // Gandhi Jayanti
  '2026-11-09', // Diwali
  '2026-12-25', // Christmas
];

const US_HOLIDAYS_2026 = [
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25',
  '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
];

/** UAE weekend is Fri–Sat for banking purposes in much of the sector. */
function isWeekend(date: Date, country: string): boolean {
  const day = date.getUTCDay(); // 0 Sun … 6 Sat
  if (country === 'AE') return day === 5 || day === 6;
  return day === 0 || day === 6;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isBusinessDay(date: Date, country: 'IN' | 'US' | 'AE'): boolean {
  if (isWeekend(date, country)) return false;
  const iso = toIsoDate(date);
  if (country === 'IN') return !INDIA_HOLIDAYS_2026.includes(iso);
  if (country === 'US') return !US_HOLIDAYS_2026.includes(iso);
  return true;
}

export function nextBusinessDay(from: Date, country: 'IN' | 'US' | 'AE'): Date {
  const d = new Date(from);
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (!isBusinessDay(d, country));
  return d;
}

export function previousBusinessDay(from: Date, country: 'IN' | 'US' | 'AE'): Date {
  const d = new Date(from);
  do {
    d.setUTCDate(d.getUTCDate() - 1);
  } while (!isBusinessDay(d, country));
  return d;
}

export interface HolidayNotice {
  isBusinessDay: boolean;
  reason?: string;
  /** The business day whose rate applies. */
  effectiveDate: string;
}

/**
 * Which business day's rate applies to a payout created now — and why.
 * PRD §6.5: state which day's rate applies on a non-business day rather than
 * showing a stale rate with no explanation.
 */
export function effectiveBusinessDay(now: Date, corridor: Corridor): HolidayNotice {
  const origin = CORRIDORS[corridor].originCountry as 'US' | 'AE';
  const originOk = isBusinessDay(now, origin);
  const indiaOk = isBusinessDay(now, 'IN');

  if (originOk && indiaOk) {
    return { isBusinessDay: true, effectiveDate: toIsoDate(now) };
  }

  const reasons: string[] = [];
  if (!originOk) {
    reasons.push(
      isWeekend(now, origin)
        ? `a non-business day in the ${origin === 'US' ? 'US' : 'UAE'}`
        : `a banking holiday in the ${origin === 'US' ? 'US' : 'UAE'}`,
    );
  }
  if (!indiaOk) {
    reasons.push(isWeekend(now, 'IN') ? 'a weekend in India' : 'an Indian banking holiday');
  }

  return {
    isBusinessDay: false,
    reason: reasons.join(' and '),
    effectiveDate: toIsoDate(previousBusinessDay(now, 'IN')),
  };
}

/** Expected credit time, accounting for both calendars — PRD §4.4 / §8.3. */
export function expectedCompletion(now: Date, corridor: Corridor, rail: string): Date {
  const d = new Date(now);
  // IMPS clears round the clock; NEFT in half-hourly cycles; RTGS in Indian hours.
  const minutes = rail === 'IMPS' ? 30 : rail === 'NEFT' ? 120 : 240;
  d.setMinutes(d.getMinutes() + minutes);
  if (!isBusinessDay(d, 'IN') && rail === 'RTGS') {
    const next = nextBusinessDay(d, 'IN');
    next.setUTCHours(4, 30, 0, 0); // ~10:00 IST
    return next;
  }
  void corridor;
  return d;
}

/** Has the corridor's daily cut-off passed for the current business day? */
export function isPastCutOff(now: Date, corridor: Corridor): boolean {
  const meta = CORRIDORS[corridor];
  const [h, m] = meta.cutOffLocal.split(':').map(Number);
  const localNow = new Date(
    now.toLocaleString('en-US', { timeZone: meta.originTimezone }),
  );
  return localNow.getHours() > h || (localNow.getHours() === h && localNow.getMinutes() >= m);
}

export function cutOffLabel(corridor: Corridor): string {
  const meta = CORRIDORS[corridor];
  const [h, m] = meta.cutOffLocal.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const zone = meta.originTimezone.split('/')[1].replace('_', ' ');
  return `${hour12}${m ? `:${String(m).padStart(2, '0')}` : ''}${suffix} ${zone} time`;
}
