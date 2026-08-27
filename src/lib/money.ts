import type { MoneyBreakdown, SendCurrency, PayoutCurrency } from '../types';

// PRD §8.2 — money display rules:
//  · always show the currency code alongside the number
//  · Indian amounts use the Indian digit grouping convention
//  · never round in a way that loses precision on a displayed total
//  · the daily rate is shown to full published precision, always with its date
//  · amounts in tables are right-aligned and monospaced

export type AnyCurrency = SendCurrency | PayoutCurrency;

const LOCALE: Record<AnyCurrency, string> = {
  INR: 'en-IN', // lakh/crore grouping
  USD: 'en-US',
  AED: 'en-AE',
};

const SYMBOL: Record<AnyCurrency, string> = {
  INR: '₹',
  USD: '$',
  AED: 'د.إ',
};

/** Number only, correctly grouped for the currency's convention. */
export function formatAmount(amount: number, currency: AnyCurrency, decimals = 2): string {
  return new Intl.NumberFormat(LOCALE[currency], {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

/** Symbol + grouped number + currency code. The default for display. */
export function formatMoney(amount: number, currency: AnyCurrency, decimals = 2): string {
  return `${SYMBOL[currency]}${formatAmount(amount, currency, decimals)} ${currency}`;
}

/** Symbol + number, no trailing code. Only where the code is already in context. */
export function formatMoneyShort(amount: number, currency: AnyCurrency, decimals = 2): string {
  return `${SYMBOL[currency]}${formatAmount(amount, currency, decimals)}`;
}

export function currencySymbol(currency: AnyCurrency): string {
  return SYMBOL[currency];
}

/**
 * A published FX rate, to full precision, always paired with the business day
 * it belongs to. PRD §8.2: "A rate without a date is meaningless in this product."
 */
export function formatRate(rate: number, corridorFrom: AnyCurrency, decimals = 4): string {
  return `1 ${corridorFrom} = ₹${formatAmount(rate, 'INR', decimals)}`;
}

export function formatRateWithDate(rate: number, businessDate: string, corridorFrom: AnyCurrency): string {
  return `${formatRate(rate, corridorFrom)} · ${formatBusinessDate(businessDate)}`;
}

export function formatBusinessDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Spread against the mid-market reference, stated explicitly — PRD §6.10. */
export function spreadPercent(ourRate: number, midMarket: number): number {
  if (!midMarket) return 0;
  return ((midMarket - ourRate) / midMarket) * 100;
}

export function formatSpread(ourRate: number, midMarket: number): string {
  const pct = spreadPercent(ourRate, midMarket);
  return `${pct >= 0 ? '' : '+'}${Math.abs(pct).toFixed(2)}%`;
}

// ─── Breakdown ───────────────────────────────────────────────────────────────
export interface BreakdownLine {
  label: string;
  amount: number;
  currency: AnyCurrency;
  /** Subtracted from the running total. */
  negative?: boolean;
  emphasis?: boolean;
  hint?: string;
}

/**
 * Expands a MoneyBreakdown into labelled lines. Every line is separate —
 * PRD §4.4: "show gross, fees, taxes, and net as separate lines. Never a
 * single blended number."
 */
export function breakdownLines(m: MoneyBreakdown): BreakdownLine[] {
  return [
    { label: 'Send amount', amount: m.sendAmount, currency: m.sendCurrency },
    { label: 'Partner fee', amount: m.partnerFee, currency: m.sendCurrency, negative: true },
    { label: 'Pi42 fee', amount: m.pi42Fee, currency: m.sendCurrency, negative: true },
    {
      label: 'Converted at published rate',
      amount: m.grossInr,
      currency: 'INR',
      hint: `Rate for ${formatBusinessDate(m.fxRateDate)}`,
    },
    { label: 'Taxes (TDS)', amount: m.taxes, currency: 'INR', negative: true },
    { label: 'Beneficiary receives', amount: m.netInr, currency: 'INR', emphasis: true },
  ];
}

export interface QuoteInput {
  sendAmount: number;
  sendCurrency: SendCurrency;
  rate: number;
  rateDate: string;
  /** Fraction, e.g. 0.004 for 0.4%. */
  pi42FeePct: number;
  pi42FixedFee: number;
  partnerFee?: number;
  /** Fraction applied to the gross INR. */
  tdsPct?: number;
}

/** Builds a full breakdown. Rounding happens once, at the end of each line. */
export function buildBreakdown(input: QuoteInput): MoneyBreakdown {
  const round2 = (n: number) => Math.round(n * 100) / 100;

  const partnerFee = round2(input.partnerFee ?? 0);
  const pi42Fee = round2(input.sendAmount * input.pi42FeePct + input.pi42FixedFee);
  const convertible = input.sendAmount - partnerFee - pi42Fee;
  const grossInr = round2(convertible * input.rate);
  const taxes = round2(grossInr * (input.tdsPct ?? 0));
  const netInr = round2(grossInr - taxes);

  return {
    sendAmount: round2(input.sendAmount),
    sendCurrency: input.sendCurrency,
    partnerFee,
    pi42Fee,
    fxRate: input.rate,
    fxRateDate: input.rateDate,
    grossInr,
    taxes,
    netInr,
  };
}

/** Solve backwards from a target INR amount the beneficiary must receive. */
export function reverseQuote(
  targetInr: number,
  input: Omit<QuoteInput, 'sendAmount'>,
): MoneyBreakdown {
  const tds = input.tdsPct ?? 0;
  const grossInr = targetInr / (1 - tds);
  const convertible = grossInr / input.rate;
  // convertible = send - send*pct - fixed - partnerFee
  const sendAmount =
    (convertible + input.pi42FixedFee + (input.partnerFee ?? 0)) / (1 - input.pi42FeePct);
  return buildBreakdown({ ...input, sendAmount });
}

/** Compact display for dashboards — 1.2M, 45.3K. Never used on a total. */
export function compact(amount: number, currency: AnyCurrency): string {
  const abs = Math.abs(amount);
  if (currency === 'INR') {
    if (abs >= 1e7) return `${SYMBOL[currency]}${(amount / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `${SYMBOL[currency]}${(amount / 1e5).toFixed(2)} L`;
  } else {
    if (abs >= 1e6) return `${SYMBOL[currency]}${(amount / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${SYMBOL[currency]}${(amount / 1e3).toFixed(1)}K`;
  }
  return formatMoneyShort(amount, currency, 0);
}

export function maskAccount(accountNumber: string): string {
  if (accountNumber.length <= 4) return accountNumber;
  return `••••${accountNumber.slice(-4)}`;
}

export function last4(accountNumber: string): string {
  return accountNumber.slice(-4);
}
