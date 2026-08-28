import type { Corridor, FxRate } from '../types';
import { CORRIDORS } from '../types';
import { isBusinessDay, previousBusinessDay, toIsoDate } from './time';

// PRD §6.10 — one published rate per corridor per business day. No expiry timer,
// no intraday re-quote. The archive is a compliance artifact: rates are
// immutable once published, and a correction is a NEW entry carrying a visible
// supersession note, never an edit in place.

const BASE_RATE: Record<Corridor, number> = {
  US_IN: 88.4200,
  AE_IN: 24.0700,
};

/** Deterministic pseudo-random so the archive is stable across reloads. */
function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

function rateFor(corridor: Corridor, isoDate: string): { rate: number; mid: number } {
  const base = BASE_RATE[corridor];
  const drift = (seeded(`${corridor}:${isoDate}`) - 0.5) * (base * 0.012);
  const mid = Number((base + drift).toFixed(4));
  // Our published rate sits inside the mid-market by a modest, stated spread.
  const spread = 0.0035 + seeded(`s:${corridor}:${isoDate}`) * 0.0015;
  const rate = Number((mid * (1 - spread)).toFixed(4));
  return { rate, mid };
}

/** Approximate origin offset from UTC; adequate for display purposes. */
function originOffsetHours(corridor: Corridor): number {
  return CORRIDORS[corridor].originCountry === 'US' ? 5 : -4;
}

/** A local wall-clock time on `isoDate` in the corridor's origin zone, as UTC. */
function originLocalIso(corridor: Corridor, isoDate: string, local: string): string {
  const [h, m] = local.split(':').map(Number);
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCHours(h + originOffsetHours(corridor), m, 0, 0);
  return d.toISOString();
}

/** Treasury publishes at the start of the business day it applies to. */
function publishedIso(corridor: Corridor, isoDate: string): string {
  return originLocalIso(corridor, isoDate, '08:00');
}

/** The cut-off closes that same business day. */
function cutOffIso(corridor: Corridor, isoDate: string): string {
  return originLocalIso(corridor, isoDate, CORRIDORS[corridor].cutOffLocal);
}

/**
 * The published row for one corridor on one calendar day.
 *
 * Non-business days are emitted explicitly, carrying the rate that applied —
 * PRD §6.10: "shown explicitly with the rate that applied, rather than omitted."
 */
function makeRateRow(corridor: Corridor, d: Date): FxRate {
  const originCountry = CORRIDORS[corridor].originCountry as 'US' | 'AE';
  const iso = toIsoDate(d);
  const businessDay = isBusinessDay(d, originCountry) && isBusinessDay(d, 'IN');

  if (businessDay) {
    const { rate, mid } = rateFor(corridor, iso);
    return {
      id: `fx_${corridor}_${iso}`,
      corridor,
      businessDate: iso,
      rate,
      midMarketRate: mid,
      publishedAt: publishedIso(corridor, iso),
      cutOffAt: cutOffIso(corridor, iso),
      isBusinessDay: true,
      publishedBy: 'treasury@pi42.com',
    };
  }

  const prevIso = toIsoDate(previousBusinessDay(d, 'IN'));
  const { rate, mid } = rateFor(corridor, prevIso);
  return {
    id: `fx_${corridor}_${iso}`,
    corridor,
    businessDate: iso,
    rate,
    midMarketRate: mid,
    publishedAt: publishedIso(corridor, prevIso),
    cutOffAt: cutOffIso(corridor, iso),
    isBusinessDay: false,
    carriedFrom: prevIso,
    publishedBy: 'treasury@pi42.com',
  };
}

/**
 * Builds the rate archive backwards from `today`, one row per corridor per
 * calendar day.
 */
export function buildRateArchive(days: number, today = new Date()): FxRate[] {
  const out: FxRate[] = [];

  (Object.keys(CORRIDORS) as Corridor[]).forEach((corridor) => {
    for (let i = 0; i < days; i++) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - i);
      d.setUTCHours(0, 0, 0, 0);
      out.push(makeRateRow(corridor, d));
    }
  });

  // A worked example of the immutability rule: one historical correction,
  // published as a new entry that supersedes the original.
  const target = out.find((r) => r.corridor === 'US_IN' && r.isBusinessDay && r.businessDate < toIsoDate(today));
  if (target) {
    const corrected: FxRate = {
      ...target,
      id: `${target.id}_r2`,
      rate: Number((target.rate + 0.0125).toFixed(4)),
      publishedAt: new Date(new Date(target.publishedAt).getTime() + 3 * 3600000).toISOString(),
      supersedesId: target.id,
      supersessionNote:
        'Corrected 3h after publication — upstream reference feed returned a stale tick at publish time. The superseded entry is retained below.',
      publishedBy: 'treasury@pi42.com',
    };
    target.supersededById = corrected.id;
    out.push(corrected);
  }

  return out.sort((a, b) => b.businessDate.localeCompare(a.businessDate));
}

/**
 * Brings a restored archive up to the current date.
 *
 * The archive is seeded once at signup and then persisted. Without this, the
 * first midnight (UTC) after a session is created leaves the newest row on
 * yesterday, `todaysRate` returns undefined, and payout creation dies with
 * "No rate published for this corridor today" — the whole money-movement flow,
 * gone, for every returning user.
 *
 * Append-only by construction: rows that already exist are never rewritten, so
 * published rates stay immutable and any supersession notes survive intact.
 * Rates are seeded by date, so a day added later gets the same value it would
 * have had if it had been generated up front.
 */
export function topUpArchive(archive: FxRate[], today = new Date()): FxRate[] {
  if (!archive.length) return buildRateArchive(400, today);

  const todayIso = toIsoDate(today);
  const appended: FxRate[] = [];

  (Object.keys(CORRIDORS) as Corridor[]).forEach((corridor) => {
    const existing = new Set(
      archive.filter((r) => r.corridor === corridor).map((r) => r.businessDate),
    );
    if (!existing.size) return;

    const newest = [...existing].sort().pop()!;
    if (newest >= todayIso) return;

    const cursor = new Date(`${newest}T00:00:00Z`);
    // Bounded so a corrupt or far-past `newest` cannot spin forever.
    for (let guard = 0; guard < 400; guard++) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      const iso = toIsoDate(cursor);
      if (iso > todayIso) break;
      if (!existing.has(iso)) appended.push(makeRateRow(corridor, new Date(cursor)));
    }
  });

  if (!appended.length) return archive;
  return [...archive, ...appended].sort((a, b) => b.businessDate.localeCompare(a.businessDate));
}

/** The rate in force for a corridor on a given date, honouring supersession. */
export function rateOn(archive: FxRate[], corridor: Corridor, isoDate: string): FxRate | undefined {
  const candidates = archive.filter(
    (r) => r.corridor === corridor && r.businessDate === isoDate && !r.supersededById,
  );
  return candidates[0];
}

export function todaysRate(archive: FxRate[], corridor: Corridor, today = new Date()): FxRate | undefined {
  return rateOn(archive, corridor, toIsoDate(today));
}

/** Chart series for the FX screen. Excludes superseded entries. */
export function rateSeries(
  archive: FxRate[],
  corridor: Corridor,
  days: 30 | 90 | 365,
): { date: string; rate: number; mid: number }[] {
  return archive
    .filter((r) => r.corridor === corridor && !r.supersededById)
    .slice(0, days)
    .map((r) => ({ date: r.businessDate, rate: r.rate, mid: r.midMarketRate }))
    .reverse();
}

export function corridorFrom(corridor: Corridor) {
  return CORRIDORS[corridor].sendCurrency;
}
