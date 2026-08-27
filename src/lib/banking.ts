import type { Rail, PennyDropResult } from '../types';
import { RAILS } from '../types';
import { isBusinessDay } from './time';

// ─── Rail selection ──────────────────────────────────────────────────────────
// PRD §4.4: "Rail selection should be automatic based on amount and time of day,
// with a manual override for advanced users."

export interface RailChoice {
  rail: Rail;
  reason: string;
  alternatives: { rail: Rail; available: boolean; reason: string }[];
}

/** Indian banking hours, roughly 09:00–16:30 IST, for RTGS availability. */
function withinIndianBankingHours(now: Date): boolean {
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const minutes = ist.getHours() * 60 + ist.getMinutes();
  return minutes >= 540 && minutes <= 990;
}

export function selectRail(amountInr: number, now = new Date()): RailChoice {
  const bankingHours = withinIndianBankingHours(now) && isBusinessDay(now, 'IN');

  const rtgsEligible = amountInr >= RAILS.RTGS.minAmount;
  const impsEligible = amountInr <= (RAILS.IMPS.maxAmount ?? Infinity);

  const alternatives: RailChoice['alternatives'] = [
    {
      rail: 'IMPS',
      available: impsEligible,
      reason: impsEligible
        ? 'Immediate, 24×7'
        : `Above the ₹${RAILS.IMPS.maxAmount!.toLocaleString('en-IN')} per-transaction ceiling`,
    },
    { rail: 'NEFT', available: true, reason: 'Half-hourly batch, no ceiling' },
    {
      rail: 'RTGS',
      available: rtgsEligible,
      reason: rtgsEligible
        ? bankingHours
          ? 'Real-time gross settlement, available now'
          : 'Eligible, but settles at the next Indian banking window'
        : `Below the ₹${RAILS.RTGS.minAmount.toLocaleString('en-IN')} minimum`,
    },
  ];

  if (rtgsEligible && bankingHours) {
    return {
      rail: 'RTGS',
      reason: 'High value and within Indian banking hours — settles in real time.',
      alternatives,
    };
  }
  if (impsEligible) {
    return {
      rail: 'IMPS',
      reason: 'Under the IMPS ceiling — credits immediately, including outside banking hours.',
      alternatives,
    };
  }
  return {
    rail: 'NEFT',
    reason: rtgsEligible
      ? 'Above the IMPS ceiling and outside RTGS hours — NEFT clears in the next cycle.'
      : 'Above the IMPS ceiling — NEFT has no upper limit.',
    alternatives,
  };
}

// ─── IFSC ────────────────────────────────────────────────────────────────────
// Format: 4 letters (bank), '0', 6 alphanumerics (branch).
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function isValidIfsc(ifsc: string): boolean {
  return IFSC_RE.test(ifsc.trim().toUpperCase());
}

export interface BankBranch {
  bankName: string;
  branch: string;
  city: string;
  state: string;
}

/** Stand-in for the IFSC directory lookup that autofills bank and branch. */
const BANK_DIRECTORY: Record<string, string> = {
  HDFC: 'HDFC Bank',
  ICIC: 'ICICI Bank',
  SBIN: 'State Bank of India',
  UTIB: 'Axis Bank',
  KKBK: 'Kotak Mahindra Bank',
  PUNB: 'Punjab National Bank',
  YESB: 'Yes Bank',
  IDFB: 'IDFC First Bank',
  INDB: 'IndusInd Bank',
  BARB: 'Bank of Baroda',
  CNRB: 'Canara Bank',
  UBIN: 'Union Bank of India',
};

const BRANCHES: { branch: string; city: string; state: string }[] = [
  { branch: 'Koramangala', city: 'Bengaluru', state: 'Karnataka' },
  { branch: 'Andheri East', city: 'Mumbai', state: 'Maharashtra' },
  { branch: 'Connaught Place', city: 'New Delhi', state: 'Delhi' },
  { branch: 'T. Nagar', city: 'Chennai', state: 'Tamil Nadu' },
  { branch: 'Banjara Hills', city: 'Hyderabad', state: 'Telangana' },
  { branch: 'Salt Lake Sector V', city: 'Kolkata', state: 'West Bengal' },
  { branch: 'Navrangpura', city: 'Ahmedabad', state: 'Gujarat' },
  { branch: 'Aundh', city: 'Pune', state: 'Maharashtra' },
];

export function lookupIfsc(ifsc: string): BankBranch | null {
  const normalised = ifsc.trim().toUpperCase();
  if (!isValidIfsc(normalised)) return null;
  const code = normalised.slice(0, 4);
  const bankName = BANK_DIRECTORY[code];
  if (!bankName) return null;
  let h = 0;
  for (let i = 0; i < normalised.length; i++) h = (h * 31 + normalised.charCodeAt(i)) >>> 0;
  const b = BRANCHES[h % BRANCHES.length];
  return { bankName, branch: b.branch, city: b.city, state: b.state };
}

export function knownBankCodes(): { code: string; name: string }[] {
  return Object.entries(BANK_DIRECTORY).map(([code, name]) => ({ code, name }));
}

// ─── Account number ──────────────────────────────────────────────────────────
export function isValidAccountNumber(acc: string): boolean {
  const t = acc.trim();
  return /^\d{9,18}$/.test(t);
}

// ─── Penny drop ──────────────────────────────────────────────────────────────
// PRD §6.5: "penny-drop verification runs and the name-match result is shown
// before the user can continue."

/** Token-based fuzzy match, tolerant of ordering and initials. */
export function nameMatchScore(supplied: string, onAccount: string): number {
  const norm = (s: string) =>
    s.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  const a = norm(supplied);
  const b = norm(onAccount);
  if (!a.length || !b.length) return 0;

  let hits = 0;
  for (const token of a) {
    if (b.includes(token)) { hits += 1; continue; }
    // An initial matching a full token counts as a partial hit.
    if (token.length === 1 && b.some((t) => t.startsWith(token))) { hits += 0.5; continue; }
    if (b.some((t) => t.length > 3 && token.length > 3 && (t.startsWith(token) || token.startsWith(t)))) {
      hits += 0.75;
    }
  }
  return Math.round((hits / Math.max(a.length, b.length)) * 100);
}

export function pennyDropOutcome(suppliedName: string, onAccountName: string): PennyDropResult {
  const score = nameMatchScore(suppliedName, onAccountName);
  return {
    state: score >= 85 ? 'verified' : score >= 50 ? 'name_mismatch' : 'failed',
    nameOnAccount: onAccountName,
    nameMatchScore: score,
    verifiedAt: new Date().toISOString(),
    reference: `PD${Date.now().toString().slice(-10)}`,
    failureReason:
      score < 50 ? 'The name on the account does not resemble the name supplied.' : undefined,
  };
}

export function generateUtr(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const seq = String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  return `PI42${yy}${mm}${dd}${seq}`;
}

// ─── Purpose codes ───────────────────────────────────────────────────────────
// PRD §4.4: drawn from a pre-defined Pi42 list and recorded against the payout
// in the API logs. NOT surfaced as a user-facing field in the Console or Embed.
const PURPOSE_CODES: Record<string, string> = {
  first_party: 'P1401',
  third_party: 'P1403',
  business: 'P0802',
};

export function purposeCodeFor(payoutType: string): string {
  return PURPOSE_CODES[payoutType] ?? 'P1499';
}
